"""Opterećenje sestre 0–100 (README 4.8), računa se iz raspored.csv, ne čuva se."""
from datetime import datetime, timedelta

import pandas as pd

SMENA_H = 12
START_H = {"dan": 7, "noc": 19}  # dan 07–19, noć 19–07

# shortcut: podrazumevane vrednosti u kodu kao rezerva, nadjačava ih pravila.csv; ukloniti kad se pravila.csv popuni
DEFAULTS = {
    "nedeljni_limit_h": 40,
    "max_uzastopnih": 3,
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


def _udeo(x: float, ref: float) -> float:
    return min(x / ref, 1.0) if ref > 0 else 0.0


def opterecenje(smene: pd.DataFrame, pravila: dict, danas) -> dict:
    """smene: raspored jedne sestre. Vraća ocenu 0–100 i komponente (za objašnjenje menadžeru)."""
    p = {**DEFAULTS, **pravila}
    danas = pd.Timestamp(danas).normalize()
    s = smene[smene["datum"] <= danas].sort_values(["datum", "smena"])

    sati_7d = SMENA_H * (s["datum"] > danas - pd.Timedelta(days=7)).sum()

    # uzastopni dani rada, računato unazad od danas (ili od juče ako danas ne radi)
    dani = set(s["datum"])
    d = danas if danas in dani else danas - pd.Timedelta(days=1)
    uzastopne = 0
    while d in dani:
        uzastopne += 1
        d -= pd.Timedelta(days=1)

    mesec = s[(s["datum"].dt.year == danas.year) & (s["datum"].dt.month == danas.month)]
    pozajmice = int(mesec["je_pozajmica"].sum())
    nedeljno = mesec.groupby(mesec["datum"].dt.isocalendar().week).size() * SMENA_H
    overtime_h = float((nedeljno - p["nedeljni_limit_h"]).clip(lower=0).sum())

    # prekršaji odmora u poslednjih 7 dana (npr. noć → dan bez slobodnog dana)
    nedavno = s[s["datum"] > danas - pd.Timedelta(days=7)]
    pocetci = [_pocetak(d_, sm) for d_, sm in zip(nedavno["datum"], nedavno["smena"])]
    odmor_prekrsaja = sum(
        (b - a).total_seconds() / 3600 - SMENA_H < p["min_odmor_h"]
        for a, b in zip(pocetci, pocetci[1:])
    )

    komp = {
        "sati_7d": float(sati_7d),
        "uzastopne": uzastopne,
        "pozajmice_mesec": pozajmice,
        "overtime_h_mesec": overtime_h,
        "odmor_prekrsaja": int(odmor_prekrsaja),
    }
    udeli = {
        "sati": (_udeo(sati_7d, p["nedeljni_limit_h"]), p["tezina_sati"]),
        "uzastopne": (_udeo(uzastopne, p["max_uzastopnih"]), p["tezina_uzastopne"]),
        "pozajmice": (_udeo(pozajmice, p["ref_pozajmica_mesec"]), p["tezina_pozajmice"]),
        "overtime": (_udeo(overtime_h, p["ref_overtime_h_mesec"]), p["tezina_overtime"]),
        "odmor": (_udeo(odmor_prekrsaja, p["ref_odmor_prekrsaja"]), p["tezina_odmor"]),
    }
    ukupno_w = sum(w for _, w in udeli.values())
    ocena = 100 * sum(u * w for u, w in udeli.values()) / ukupno_w
    return {
        "ocena": round(ocena, 1),
        "u_crvenom": ocena >= p["prag_crveno"],
        **komp,
    }


def opterecenje_svih(raspored: pd.DataFrame, pravila: dict, danas, sestra_ids=None) -> dict:
    """{sestra_id: opterecenje(...)}; sestre bez smena dobijaju ocenu 0 ako su u sestra_ids."""
    grupe = {k: g for k, g in raspored.groupby("sestra_id")}
    ids = list(sestra_ids) if sestra_ids is not None else list(grupe)
    prazno = raspored.iloc[0:0]
    return {i: opterecenje(grupe.get(i, prazno), pravila, danas) for i in ids}
