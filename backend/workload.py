"""Opterećenje sestre 0–100 (README 4.8), računa se iz rasporeda, ne čuva se.
Raspored mora imati kolonu `sati` (trajanje smene), vidi `dodaj_sate`."""
from datetime import datetime, timedelta

import pandas as pd

START_H = {"dan": 7, "noc": 19}  # početak smene; trajanje je u koloni `sati` (8 ili 12, iz odeljenja.csv)

# shortcut: podrazumevane vrednosti u kodu kao rezerva, nadjačava ih pravila.csv; ukloniti kad se pravila.csv popuni
DEFAULTS = {
    "nedeljni_limit_h": 40,
    "max_uzastopnih_12h": 3,
    "max_uzastopnih_8h": 5,
    "min_odmor_h": 10,
    "ref_pozajmica_mesec": 4,
    "ref_overtime_h_mesec": 12,
    "ref_odmor_prekrsaja": 2,
    "tezina_sati": 0.30,
    "tezina_uzastopne": 0.25,
    "tezina_pozajmice": 0.15,
    "tezina_overtime": 0.20,
    "tezina_odmor": 0.10,
    "prag_crveno": 70,
}


def _pocetak(datum, smena) -> datetime:
    return pd.Timestamp(datum).to_pydatetime() + timedelta(hours=START_H[smena])


def _max_uzastopnih(p: dict, sati: float) -> float:
    return p[f"max_uzastopnih_{int(sati)}h"]


def _odmor_h(a, b) -> float:
    """Odmor između smena a i b (redovi sa datum, smena, sati), a pre b."""
    return (_pocetak(b.datum, b.smena) - _pocetak(a.datum, a.smena)).total_seconds() / 3600 - a.sati


def krsi_pravila(smene: pd.DataFrame, datum, pravila: dict) -> list[str]:
    """Razlozi (prazna lista = u redu) zbog kojih raspored `smene` sestre (uključujući smenu na `datum`)
    krši pravila: uzastopne smene, nedeljni limit, odmor oko te smene."""
    p = {**DEFAULTS, **pravila}
    datum = pd.Timestamp(datum).normalize()
    s = smene.sort_values(["datum", "smena"])
    razlozi = []

    dani = set(s["datum"])
    run, d = 1, datum - pd.Timedelta(days=1)
    while d in dani:
        run, d = run + 1, d - pd.Timedelta(days=1)
    d = datum + pd.Timedelta(days=1)
    while d in dani:
        run, d = run + 1, d + pd.Timedelta(days=1)
    sati_smene = s[s["datum"] == datum]["sati"].iloc[0]
    if run > _max_uzastopnih(p, sati_smene):
        razlozi.append(f"{run}. smena zaredom")

    nedelja = s[s["datum"].dt.isocalendar().week == datum.isocalendar().week]
    if nedelja["sati"].sum() > p["nedeljni_limit_h"]:
        razlozi.append(f"prekovremeni rad ({nedelja['sati'].sum():g} h nedeljno)")

    redovi = list(s.itertuples())
    if any(
        datum in (a.datum, b.datum) and _odmor_h(a, b) < p["min_odmor_h"]
        for a, b in zip(redovi, redovi[1:])
    ):
        razlozi.append("premalo odmora")
    return razlozi


def _udeo(x: float, ref: float) -> float:
    return min(x / ref, 1.0) if ref > 0 else 0.0


def opterecenje(smene: pd.DataFrame, pravila: dict, danas) -> dict:
    """smene: raspored jedne sestre. Vraća ocenu 0–100 i komponente (za objašnjenje menadžeru)."""
    p = {**DEFAULTS, **pravila}
    danas = pd.Timestamp(danas).normalize()
    s = smene[smene["datum"] <= danas].sort_values(["datum", "smena"])

    sati_7d = s.loc[s["datum"] > danas - pd.Timedelta(days=7), "sati"].sum()

    # uzastopni dani rada, računato unazad od danas (ili od juče ako danas ne radi)
    dani = set(s["datum"])
    d = danas if danas in dani else danas - pd.Timedelta(days=1)
    uzastopne = 0
    while d in dani:
        uzastopne += 1
        d -= pd.Timedelta(days=1)

    mesec = s[(s["datum"].dt.year == danas.year) & (s["datum"].dt.month == danas.month)]
    pozajmice = int(mesec["je_pozajmica"].sum())
    nedeljno = mesec.groupby(mesec["datum"].dt.isocalendar().week)["sati"].sum()
    overtime_h = float((nedeljno - p["nedeljni_limit_h"]).clip(lower=0).sum())

    # prekršaji odmora u poslednjih 7 dana (npr. noć → dan bez slobodnog dana)
    nedavno = s[s["datum"] > danas - pd.Timedelta(days=7)]
    redovi = list(nedavno.itertuples())
    odmor_prekrsaja = sum(_odmor_h(a, b) < p["min_odmor_h"] for a, b in zip(redovi, redovi[1:]))

    max_uz = _max_uzastopnih(p, s["sati"].iloc[-1]) if len(s) else p["max_uzastopnih_12h"]
    komp = {
        "sati_7d": float(sati_7d),
        "uzastopne": uzastopne,
        "pozajmice_mesec": pozajmice,
        "overtime_h_mesec": overtime_h,
        "odmor_prekrsaja": int(odmor_prekrsaja),
    }
    udeli = {
        "sati": (_udeo(sati_7d, p["nedeljni_limit_h"]), p["tezina_sati"]),
        "uzastopne": (_udeo(uzastopne, max_uz), p["tezina_uzastopne"]),
        "pozajmice": (_udeo(pozajmice, p["ref_pozajmica_mesec"]), p["tezina_pozajmice"]),
        "overtime": (_udeo(overtime_h, p["ref_overtime_h_mesec"]), p["tezina_overtime"]),
        "odmor": (_udeo(odmor_prekrsaja, p["ref_odmor_prekrsaja"]), p["tezina_odmor"]),
    }
    ukupno_w = sum(w for _, w in udeli.values())
    ocena = 100 * sum(u * w for u, w in udeli.values()) / ukupno_w
    return {
        "ocena": round(ocena, 1),
        "u_crvenom": bool(ocena >= p["prag_crveno"]),
        **komp,
    }


def opterecenje_svih(raspored: pd.DataFrame, pravila: dict, danas, sestra_ids=None) -> dict:
    """{sestra_id: opterecenje(...)}; sestre bez smena dobijaju ocenu 0 ako su u sestra_ids."""
    grupe = {k: g for k, g in raspored.groupby("sestra_id")}
    ids = list(sestra_ids) if sestra_ids is not None else list(grupe)
    prazno = raspored.iloc[0:0]
    return {i: opterecenje(grupe.get(i, prazno), pravila, danas) for i in ids}


def dodaj_sate(raspored: pd.DataFrame, odeljenja: pd.DataFrame) -> pd.DataFrame:
    """Dodaje kolonu `sati` iz odeljenja.trajanje_smene_h (12 h za 24/7, 8 h za dnevna odeljenja)."""
    sati = odeljenja.set_index("id")["trajanje_smene_h"]
    return raspored.assign(sati=raspored["odeljenje_id"].map(sati))
