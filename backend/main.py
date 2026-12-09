"""FastAPI rute. Pokretanje: uvicorn backend.main:app --reload (jedan proces: CSV nema zaključavanje)."""
from typing import Literal

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend import data
from backend.borrowing import odobri, predlozi
from backend.graph import graf_odeljenja
from backend.recommendations import preporuke, prognoza_pacijenata
from backend.workload import dodaj_sate, opterecenje_svih

app = FastAPI(title="Pozajmica sestara")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"], allow_methods=["*"], allow_headers=["*"])

POZ_KOLONE = ["id", "sestra_id", "od_odeljenja", "do_odeljenja", "datum", "smena", "razlog", "status"]
IZM_KOLONE = ["odeljenje_id", "datum", "smena", "potrebno_sestara", "min_charge_nurse", "faktor_prognoze"]
_kes: dict = {}  # računanje predloga traje ~sekundu; briše se pri svakom upisu
_opt_kes: dict = {}  # opterećenje do `danas` ne menjaju izmene za nedelju koja se planira


# ---------- pomoćne ----------
def _danas() -> pd.Timestamp:
    return pd.Timestamp(data.ucitaj_pravila()["demo_danas"])


def _opseg(od=None, do=None):
    """Podrazumevano: nedelja koja se planira (od sutra, 7 dana)."""
    od = pd.Timestamp(od) if od else _danas() + pd.Timedelta(days=1)
    do = pd.Timestamp(do) if do else od + pd.Timedelta(days=6)
    return od, do


def _raspored() -> pd.DataFrame:
    return dodaj_sate(data.ucitaj_raspored(), data.ucitaj_odeljenja())


def _preporuke(od, do, raspored=None, izmene=None) -> list[dict]:
    return preporuke(
        data.ucitaj_odeljenja(), data.ucitaj_pacijenti_istorija(),
        _raspored() if raspored is None else raspored, data.ucitaj_sestre(),
        data.ucitaj_izmene_menadzera() if izmene is None else izmene, list(pd.date_range(od, do)),
    )


def _d(x) -> str:
    return pd.Timestamp(x).strftime("%Y-%m-%d")


def _rec_json(x: dict) -> dict:
    return {**x, "datum": _d(x["datum"])}


def _opterecenja() -> dict:
    # shortcut: keš se ne briše ako se ručno menjaju prošle smene u CSV-u; restart servera ga osvežava
    if "opt" not in _opt_kes:
        pr = data.ucitaj_pravila()
        _opt_kes["opt"] = opterecenje_svih(_raspored(), pr, _danas(), sestra_ids=data.ucitaj_sestre()["id"])
    return _opt_kes["opt"]


def _predlozi() -> tuple[list[dict], list[dict]]:
    """Računa predloge za nedelju koja se planira i čuva ih u pozajmice.csv (status `predlog`).
    Odbijeni se ne predlažu ponovo; isti predlog zadržava isti id."""
    if "pred" in _kes:
        return _kes["pred"]
    pr, o = data.ucitaj_pravila(), data.ucitaj_odeljenja()
    od, do = _opseg()
    r = dodaj_sate(data.ucitaj_raspored(), o)
    sestre = data.ucitaj_sestre()
    poz = data.ucitaj_pozajmice()
    odbijeno = {(x.sestra_id, x.datum, x.smena, x.do_odeljenja) for x in poz[poz["status"] == "odbijeno"].itertuples()}
    p, nep = predlozi(
        _preporuke(od, do, r), r, sestre, data.ucitaj_veze(), graf_odeljenja(data.ucitaj_veze_odeljenja()),
        data.ucitaj_dostupnost_dani(), pr, _danas(), odbijeno, _opterecenja(),
    )
    stari = {(x.sestra_id, x.do_odeljenja, x.datum, x.smena): x.id for x in poz[poz["status"] == "predlog"].itertuples()}
    brojevi = [int(i[1:]) for i in poz["id"]] or [0]
    sledeci = max(brojevi) + 1
    for x in p:
        k = (x["sestra_id"], x["do_odeljenja"], x["datum"], x["smena"])
        x["id"] = stari.get(k) or f"P{sledeci:03d}"
        sledeci += 0 if k in stari else 1
    nove = pd.DataFrame(p, columns=POZ_KOLONE + ["ocena"])[POZ_KOLONE]
    ostalo = poz[poz["status"] != "predlog"]
    data.sacuvaj("pozajmice.csv", pd.concat([ostalo, nove], ignore_index=True) if len(nove) else ostalo)
    _kes["pred"] = (p, nep)
    return _kes["pred"]


def _pred_json(x: dict) -> dict:
    return {**x, "datum": _d(x["datum"])}


# ---------- referentni podaci ----------
@app.get("/config")
def config():
    od, do = _opseg()
    return {"danas": _d(_danas()), "nedelja_od": _d(od), "nedelja_do": _d(do)}


@app.get("/sestre")
def sestre():
    return data.ucitaj_sestre().fillna("").to_dict("records")


@app.get("/odeljenja")
def odeljenja():
    return data.ucitaj_odeljenja().to_dict("records")


# ---------- sestra ----------
@app.get("/sestra/{sestra_id}/kalendar")
def kalendar(sestra_id: str, od: str | None = None, do: str | None = None):
    r = _raspored()
    r = r[r["sestra_id"] == sestra_id]
    if od:
        r = r[r["datum"] >= pd.Timestamp(od)]
    if do:
        r = r[r["datum"] <= pd.Timestamp(do)]
    r = r.sort_values(["datum", "smena"])
    naziv = data.ucitaj_odeljenja().set_index("id")["naziv"]
    smene = [
        {"datum": _d(x.datum), "smena": x.smena, "odeljenje_id": x.odeljenje_id, "odeljenje": naziv[x.odeljenje_id],
         "je_pozajmica": bool(x.je_pozajmica), "sati": int(x.sati),
         "pocetak": "07:00" if x.smena == "dan" else "19:00",
         "kraj": f"{((7 if x.smena == 'dan' else 19) + int(x.sati)) % 24:02d}:00"}
        for x in r.itertuples()
    ]
    return {"smene": smene, "broj_smena": len(smene), "sati": int(r["sati"].sum())}


class DanStatus(BaseModel):
    datum: str
    status: Literal["moze", "ne_moze", "radije_ne"]


class Dostupnost(BaseModel):
    nedelja_od: str
    broj_smena_zeli: int | None = None  # None = "Default (whatever works)"
    preferencija: Literal["dan", "noc", "svejedno"]
    dani: list[DanStatus] = []


@app.get("/sestra/{sestra_id}/dostupnost")
def dostupnost(sestra_id: str, nedelja_od: str | None = None):
    od, do = _opseg(nedelja_od)
    d = data.ucitaj_dostupnost()
    d = d[(d["sestra_id"] == sestra_id) & (d["nedelja_od"] == _d(od))]
    dani = data.ucitaj_dostupnost_dani()
    dani = dani[(dani["sestra_id"] == sestra_id) & (dani["datum"] >= od) & (dani["datum"] <= do)]
    zeli = d.iloc[0] if len(d) else None
    return {
        "nedelja_od": _d(od),
        "broj_smena_zeli": None if zeli is None or pd.isna(zeli.broj_smena_zeli) else int(zeli.broj_smena_zeli),
        "preferencija": None if zeli is None else zeli.preferencija,
        "dani": [{"datum": _d(x.datum), "status": x.status} for x in dani.itertuples()],
    }


@app.put("/sestra/{sestra_id}/dostupnost")
def postavi_dostupnost(sestra_id: str, body: Dostupnost):
    if sestra_id not in set(data.ucitaj_sestre()["id"]):
        raise HTTPException(404, "nepoznata sestra")
    od, do = _opseg(body.nedelja_od)
    d = data.ucitaj_dostupnost()
    d = d[~((d["sestra_id"] == sestra_id) & (d["nedelja_od"] == _d(od)))].reset_index(drop=True)
    d.loc[len(d)] = [sestra_id, _d(od), body.broj_smena_zeli, body.preferencija]
    dani = data.ucitaj_dostupnost_dani()
    dani = dani[~((dani["sestra_id"] == sestra_id) & (dani["datum"] >= od) & (dani["datum"] <= do))].reset_index(drop=True)
    for x in body.dani:
        if not od <= pd.Timestamp(x.datum) <= do:
            raise HTTPException(422, f"datum {x.datum} nije u nedelji {_d(od)}")
        dani.loc[len(dani)] = [sestra_id, pd.Timestamp(x.datum), x.status]
    data.sacuvaj("dostupnost.csv", d)
    data.sacuvaj("dostupnost_dani.csv", dani)
    _kes.clear()
    return dostupnost(sestra_id, body.nedelja_od)


@app.get("/tim")
def tim(odeljenje_id: str, datum: str, smena: Literal["dan", "noc"]):
    r = _raspored()
    r = r[(r["odeljenje_id"] == odeljenje_id) & (r["datum"] == pd.Timestamp(datum)) & (r["smena"] == smena)]
    s = data.ucitaj_sestre().set_index("id")
    return [
        {"sestra_id": x.sestra_id, "ime": s.loc[x.sestra_id, "ime"], "je_charge_nurse": bool(s.loc[x.sestra_id, "je_charge_nurse"]),
         "je_pozajmica": bool(x.je_pozajmica)}
        for x in r.itertuples()
    ]


# ---------- menadžer ----------
@app.get("/menadzer/preporuke")
def menadzer_preporuke(od: str | None = None, do: str | None = None, odeljenje_id: str | None = None):
    od, do = _opseg(od, do)
    rec = _preporuke(od, do)
    return [_rec_json(x) for x in rec if odeljenje_id in (None, x["odeljenje_id"])]


@app.get("/menadzer/smena")
def detalji_smene(odeljenje_id: str, datum: str, smena: Literal["dan", "noc"]):
    d = pd.Timestamp(datum)
    rec = [x for x in _preporuke(d, d) if (x["odeljenje_id"], x["smena"]) == (odeljenje_id, smena)]
    if not rec:
        raise HTTPException(404, "ta smena ne postoji")
    o = data.ucitaj_odeljenja().set_index("id").loc[odeljenje_id]
    izm = data.ucitaj_izmene_menadzera()
    izm = izm[(izm["odeljenje_id"] == odeljenje_id) & (izm["datum"] == d) & (izm["smena"] == smena)]
    pac = prognoza_pacijenata(data.ucitaj_pacijenti_istorija(), odeljenje_id, d, smena)
    p, nep = _predlozi()
    mine = lambda x: (x["datum"], x["smena"]) == (d, smena) and odeljenje_id in (x["do_odeljenja"], x["od_odeljenja"])
    return {
        **_rec_json(rec[0]),
        "prognoza_pacijenata": pac, "odnos_pacijenata_po_sestri": int(o["odnos_pacijenata_po_sestri"]),
        "izmena": {k: None if pd.isna(izm.iloc[0][k]) else (float if k == "faktor_prognoze" else int)(izm.iloc[0][k])
                   for k in ("potrebno_sestara", "min_charge_nurse", "faktor_prognoze")} if len(izm) else None,
        "tim": tim(odeljenje_id, datum, smena),
        "predlozi": [_pred_json(x) for x in p if mine(x)],
        "nepopunjeno": [_pred_json(x) for x in nep if (x["odeljenje_id"], x["datum"], x["smena"]) == (odeljenje_id, d, smena)],
    }


class Izmena(BaseModel):
    odeljenje_id: str
    datum: str
    smena: Literal["dan", "noc"]
    potrebno_sestara: int | None = None
    min_charge_nurse: int | None = None
    faktor_prognoze: float | None = None


@app.put("/menadzer/izmena")
def izmena(body: Izmena):
    """Ručna izmena za jednu smenu (prednost nad prognozom). Sva tri polja prazna = briše izmenu.
    Odgovor su ažurirani detalji smene (preporuke i predlozi se preračunavaju)."""
    if body.odeljenje_id not in set(data.ucitaj_odeljenja()["id"]):
        raise HTTPException(404, "nepoznato odeljenje")
    d = pd.Timestamp(body.datum)
    izm = data.ucitaj_izmene_menadzera()
    izm = izm[~((izm["odeljenje_id"] == body.odeljenje_id) & (izm["datum"] == d) & (izm["smena"] == body.smena))].reset_index(drop=True)
    vrednosti = [body.potrebno_sestara, body.min_charge_nurse, body.faktor_prognoze]
    if any(v is not None for v in vrednosti):
        izm.loc[len(izm)] = [body.odeljenje_id, d, body.smena, *vrednosti]
    izm = izm.astype({"potrebno_sestara": "Int64", "min_charge_nurse": "Int64"})
    data.sacuvaj("izmene_menadzera.csv", izm[IZM_KOLONE])
    _kes.clear()
    return detalji_smene(body.odeljenje_id, body.datum, body.smena)


@app.get("/menadzer/predlozi")
def menadzer_predlozi():
    p, nep = _predlozi()
    return {"predlozi": [_pred_json(x) for x in p], "nepopunjeno": [_pred_json(x) for x in nep]}


def _predlog_ili_greska(pid: str) -> pd.DataFrame:
    _predlozi()  # osveži: stari predlog koji više ne važi nestaje
    poz = data.ucitaj_pozajmice()
    if not ((poz["id"] == pid) & (poz["status"] == "predlog")).any():
        raise HTTPException(409, "predlog ne postoji ili više ne važi, osveži listu")
    return poz


@app.post("/menadzer/predlozi/{pid}/odobri")
def odobri_predlog(pid: str):
    poz = _predlog_ili_greska(pid)
    poz, r, v = odobri(poz, pid, data.ucitaj_raspored(), data.ucitaj_veze())
    data.sacuvaj("raspored.csv", r.astype({"je_pozajmica": int}))
    data.sacuvaj("veze.csv", v.astype({"broj_smena_tamo": int}))
    data.sacuvaj("pozajmice.csv", poz[POZ_KOLONE])
    _kes.clear()
    return menadzer_predlozi()


@app.post("/menadzer/predlozi/{pid}/odbij")
def odbij_predlog(pid: str):
    poz = _predlog_ili_greska(pid)
    poz.loc[poz["id"] == pid, "status"] = "odbijeno"
    data.sacuvaj("pozajmice.csv", poz[POZ_KOLONE])
    _kes.clear()
    return menadzer_predlozi()


@app.get("/menadzer/opterecenje")
def menadzer_opterecenje():
    s = data.ucitaj_sestre().set_index("id")
    rez = [{"sestra_id": i, "ime": s.loc[i, "ime"], "maticno_odeljenje_id": s.loc[i, "maticno_odeljenje_id"], **o}
           for i, o in _opterecenja().items()]
    return sorted(rez, key=lambda x: (-x["ocena"], x["sestra_id"]))


def _metrike(r: pd.DataFrame, od, do) -> dict:
    rec = _preporuke(od, do, r)
    nedelja = r[(r["datum"] >= od) & (r["datum"] <= do)]
    pr = data.ucitaj_pravila()
    sati = nedelja.groupby(["sestra_id", nedelja["datum"].dt.isocalendar().week])["sati"].sum()
    opt = opterecenje_svih(r, pr, do, sestra_ids=data.ucitaj_sestre()["id"])
    return {
        "smene_sa_manjkom": sum(x["potreba"] > 0 for x in rec),
        "overtime_sati": float((sati - pr["nedeljni_limit_h"]).clip(lower=0).sum()),
        "sestre_u_crvenom": sum(o["u_crvenom"] for o in opt.values()),
        "charge_pokrivenost_pct": round(100 * sum(x["manjak_charge"] == 0 for x in rec) / len(rec), 1),
    }


@app.get("/metrike")
def metrike():
    """Pre (odobrene pozajmice poništene) i posle (trenutni raspored) za nedelju koja se planira."""
    if "met" not in _kes:
        od, do = _opseg()
        poz = data.ucitaj_pozajmice()
        pre = data.ucitaj_raspored()
        for x in poz[poz["status"] == "odobreno"].itertuples():
            m = (pre["sestra_id"] == x.sestra_id) & (pre["datum"] == x.datum) & (pre["smena"] == x.smena)
            if "slobodna" in x.razlog:  # shortcut: razlikuje slobodnu sestru od one iz viška po tekstu razloga (borrowing.py)
                pre = pre[~m]
            else:
                pre.loc[m, ["odeljenje_id", "je_pozajmica"]] = [x.od_odeljenja, 0]
        o = data.ucitaj_odeljenja()
        _kes["met"] = {"pre": _metrike(dodaj_sate(pre, o), od, do), "posle": _metrike(_raspored(), od, do)}
    return _kes["met"]
