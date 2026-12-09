"""Rangiranje sestara kao kandidata za odeljenje (README 7, korak 4):
ocena = težina_veze − faktor × (opterećenje / 100)."""
import pandas as pd

FAKTOR_OPTERECENJA = 0.5  # shortcut: u kodu kao rezerva, pravila.csv ključ `faktor_opterecenja` ima prednost


def rangiraj(
    odeljenje_id: str,
    veze: pd.DataFrame,
    opterecenja: dict,
    pravila: dict | None = None,
    maticna: dict | None = None,
) -> list[dict]:
    """Sestre sa vezom do odeljenja, najbolja prva. `maticna` {sestra_id: odeljenje_id}:
    sestre kojima je to matično odeljenje se izostavljaju (ne pozajmljuju se).
    Tvrda pravila (minimum, dostupnost, odmor) proverava borrowing.py, ne ovaj modul."""
    f = (pravila or {}).get("faktor_opterecenja", FAKTOR_OPTERECENJA)
    ve = veze[(veze["odeljenje_id"] == odeljenje_id) & (veze["tezina"] > 0)]
    rez = []
    for sestra_id, tezina in zip(ve["sestra_id"], ve["tezina"]):
        if maticna and maticna.get(sestra_id) == odeljenje_id:
            continue
        o = opterecenja.get(sestra_id)
        if o is None:
            continue
        rez.append({
            "sestra_id": sestra_id,
            "tezina_veze": float(tezina),
            "opterecenje": o["ocena"],
            "u_crvenom": o["u_crvenom"],
            "ocena": round(float(tezina) - f * o["ocena"] / 100, 3),
        })
    return sorted(rez, key=lambda r: (-r["ocena"], r["sestra_id"]))
