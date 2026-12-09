"""Prognoza potrebnih sestara i preporuke +1 / +2 / −1 je u redu / OK (README 4.2–4.5).
Sve se računa, ništa se ne čuva. Ručne izmene menadžera imaju prednost."""
import math

import pandas as pd


def prognoza_pacijenata(istorija: pd.DataFrame, odeljenje_id: str, datum, smena: str) -> float | None:
    """Prosek istih dana u nedelji i iste smene iz istorije. None ako nema istorije."""
    d = pd.Timestamp(datum)
    h = istorija[
        (istorija["odeljenje_id"] == odeljenje_id)
        & (istorija["smena"] == smena)
        & (istorija["datum"].dt.day_of_week == d.weekday())
    ]
    return float(h["broj_pacijenata"].mean()) if len(h) else None


def smene_odeljenja(odeljenja: pd.DataFrame, datumi) -> list[tuple[str, pd.Timestamp, str]]:
    """Sve (odeljenje, datum, smena) koje postoje: 24/7 dan+noć svaki dan, dnevno samo dan pon–pet."""
    rez = []
    for o in odeljenja.itertuples():
        for d in datumi:
            if o.tip_rada == "24/7":
                rez += [(o.id, d, "dan"), (o.id, d, "noc")]
            elif d.weekday() < 5:
                rez.append((o.id, d, "dan"))
    return rez


def preporuke(odeljenja, istorija, raspored, sestre, izmene, datumi) -> list[dict]:
    """Po jedan red za svaku smenu: potrebno, raspoređeno, charge, manjak i preporuka."""
    charge = set(sestre.loc[sestre["je_charge_nurse"] == 1, "id"])
    po_smeni = {k: g for k, g in raspored.groupby(["odeljenje_id", "datum", "smena"])}
    izm = {(r.odeljenje_id, r.datum, r.smena): r for r in izmene.itertuples()}
    o_by_id = odeljenja.set_index("id")
    rez = []
    for oid, datum, smena in smene_odeljenja(odeljenja, datumi):
        o = o_by_id.loc[oid]
        g = po_smeni.get((oid, datum, smena))
        ids = list(g["sestra_id"]) if g is not None else []
        i = izm.get((oid, datum, smena))
        faktor = 1.0 if i is None or pd.isna(i.faktor_prognoze) else float(i.faktor_prognoze)
        pac = prognoza_pacijenata(istorija, oid, datum, smena)
        potrebno = max(int(o.min_sestara), math.ceil(pac * faktor / o.odnos_pacijenata_po_sestri)) if pac is not None else int(o.min_sestara)
        min_charge = int(o.min_charge_nurse)
        if i is not None:
            if not pd.isna(i.potrebno_sestara):
                potrebno = int(i.potrebno_sestara)
            if not pd.isna(i.min_charge_nurse):
                min_charge = int(i.min_charge_nurse)
        n_charge = sum(s in charge for s in ids)
        manjak_charge = max(0, min_charge - n_charge)
        delta = potrebno - len(ids)
        potreba = max(delta, manjak_charge) if manjak_charge else delta  # >0 fali, <0 višak
        rez.append({
            "odeljenje_id": oid, "datum": datum, "smena": smena,
            "potrebno": potrebno, "rasporedjeno": len(ids), "charge": n_charge,
            "min_charge": min_charge, "manjak_charge": manjak_charge, "potreba": potreba,
            "preporuka": f"+{potreba}" if potreba > 0 else (f"{potreba} je u redu" if potreba < 0 else "OK"),
            "upozorenje": "nema charge nurse" if manjak_charge else "",
        })
    return rez
