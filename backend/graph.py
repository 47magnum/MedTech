"""Grafovi (README 4.6): odeljenje → odeljenje (veze_odeljenja.csv) i sestra → odeljenje (veze.csv)."""
import pandas as pd


def graf_odeljenja(veze_odeljenja: pd.DataFrame) -> dict[str, dict[str, float]]:
    """{od: {do: tezina}}, usmereno: ICU → PCU ne znači PCU → ICU."""
    g: dict[str, dict[str, float]] = {}
    for od, do, w in zip(veze_odeljenja["od_id"], veze_odeljenja["do_id"], veze_odeljenja["tezina"]):
        g.setdefault(od, {})[do] = float(w)
    return g


def moze_da_primi(graf: dict, odeljenje_id: str) -> bool:
    """Da li ijedna grana vodi u odeljenje (ICU, ED, PSIH... ne primaju pozajmice)."""
    return any(odeljenje_id in izlazi for izlazi in graf.values())


def ojacaj_vezu(veze: pd.DataFrame, sestra_id: str, odeljenje_id: str, datum, korak: float = 0.05) -> pd.DataFrame:
    """Posle odobrene pozajmice veza jača (README 4.6). Nova veza nastaje ako je nije bilo.
    shortcut: fiksan korak, ne zavisi od w grane; podesiti kad tim odluči šta znači w."""
    veze = veze.reset_index(drop=True)
    m = (veze["sestra_id"] == sestra_id) & (veze["odeljenje_id"] == odeljenje_id)
    datum = pd.Timestamp(datum).strftime("%Y-%m-%d")
    if not m.any():
        veze.loc[len(veze)] = [sestra_id, odeljenje_id, korak, 1, datum]
        return veze
    veze.loc[m, "tezina"] = (veze.loc[m, "tezina"] + korak).clip(upper=1.0).round(3)
    veze.loc[m, "broj_smena_tamo"] += 1
    veze.loc[m, "poslednji_put"] = datum
    return veze
