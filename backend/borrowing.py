"""Greedy predlozi pozajmica (README 7) i odobravanje. Sestra ne bira i ne prihvata, predlaže sistem, odobrava menadžer."""
import pandas as pd

from backend.graph import moze_da_primi, ojacaj_vezu
from backend.ranking import rangiraj
from backend.workload import krsi_pravila, opterecenje_svih

KAZNA_RADIJE_NE = 0.1  # shortcut: u kodu kao rezerva, pravila.csv ključ `kazna_radije_ne` ima prednost


def predlozi(preporuke, raspored, sestre, veze, graf, dostupnost_dani, pravila, danas, iskljuci=frozenset(), opt=None):
    """raspored mora imati kolonu `sati` (workload.dodaj_sate). Vraća (predlozi, nepopunjeno).
    `iskljuci`: skup (sestra_id, datum, smena, do_odeljenja) koje je menadžer odbio.
    Kandidat je sestra koja je tu smenu raspoređena u odeljenju sa viškom ili je slobodna;
    shortcut: ne gleda `dostupnost.csv` (željeni broj smena i dan/noć), samo `dostupnost_dani.csv`."""
    r = raspored.copy()
    maticna = dict(zip(sestre["id"], sestre["maticno_odeljenje_id"]))
    charge = set(sestre.loc[sestre["je_charge_nurse"] == 1, "id"])
    if opt is None:
        opt = opterecenje_svih(r, pravila, danas, sestra_ids=sestre["id"])
    kazna = pravila.get("kazna_radije_ne", KAZNA_RADIJE_NE)
    status = {(d.sestra_id, d.datum): d.status for d in dostupnost_dani.itertuples()}

    # višak po smeni (nakon pozajmice se smanjuje) i viškovi charge nurse
    stanje = {(p["odeljenje_id"], p["datum"], p["smena"]): dict(p) for p in preporuke}
    for p in stanje.values():
        p["visak"] = max(0, -p["potreba"])
        p["visak_charge"] = max(0, p["charge"] - p["min_charge"])

    rupe = []
    for p in stanje.values():
        for i in range(max(0, p["potreba"])):
            rupe.append((i >= p["manjak_charge"], -p["potreba"], p["datum"], p["smena"], p["odeljenje_id"], i < p["manjak_charge"]))
    rupe.sort(key=lambda x: x[:4])  # charge prvo, pa najveći manjak

    out, nepopunjeno = [], []
    for _, _, datum, smena, cilj, treba_charge in rupe:
        slot = r[(r["datum"] == datum) & (r["smena"] == smena)]
        na_slotu = dict(zip(slot["sestra_id"], slot["odeljenje_id"]))
        eligible, slobodne = {}, {}
        for sid in sestre["id"]:
            if na_slotu.get(sid) == cilj or status.get((sid, datum)) == "ne_moze" or (sid, datum, smena, cilj) in iskljuci:
                continue
            if treba_charge and sid not in charge:
                continue
            if sid in na_slotu:  # već radi tu smenu: sme samo iz odeljenja sa viškom
                donor = stanje[(na_slotu[sid], datum, smena)]
                if donor["visak"] < 1 or (sid in charge and donor["visak_charge"] < 1):
                    continue
            nova = r[r["sestra_id"] == sid]
            if sid not in na_slotu:
                nova = pd.concat([nova, pd.DataFrame([{"sestra_id": sid, "datum": datum, "smena": smena,
                                                       "odeljenje_id": cilj, "je_pozajmica": 1,
                                                       "sati": raspored.loc[raspored["odeljenje_id"] == cilj, "sati"].iloc[0]}])])
            if krsi_pravila(nova, datum, pravila):
                continue
            (eligible if sid in na_slotu else slobodne)[sid] = opt[sid]

        # prvo sestre koje tu smenu već rade u odeljenju sa viškom (nema novih sati, nema overtime-a),
        # tek ako njih nema, slobodne sestre
        for grupa in (eligible, slobodne):
            rang = rangiraj(cilj, veze, grupa, pravila, maticna)
            for k in rang:
                if status.get((k["sestra_id"], datum)) == "radije_ne":
                    k["ocena"] = round(k["ocena"] - kazna, 3)
            rang.sort(key=lambda k: (-k["ocena"], k["sestra_id"]))
            if rang:
                break

        if not rang:
            nepopunjeno.append({
                "odeljenje_id": cilj, "datum": datum, "smena": smena, "charge": treba_charge,
                "razlog": "nema slobodnih, potrebna dodatna smena ili agencija" if moze_da_primi(graf, cilj)
                else f"pozajmica nije dozvoljena (ni jedna grana ne vodi u {cilj}), potrebna dodatna smena ili agencija",
            })
            continue

        k = rang[0]
        sid = k["sestra_id"]
        od = na_slotu.get(sid, maticna[sid])
        if sid in na_slotu:
            stanje[(od, datum, smena)]["visak"] -= 1
            if sid in charge:
                stanje[(od, datum, smena)]["visak_charge"] -= 1
            r.loc[(r["sestra_id"] == sid) & (r["datum"] == datum) & (r["smena"] == smena), ["odeljenje_id", "je_pozajmica"]] = [cilj, 1]
        else:
            r = pd.concat([r, pd.DataFrame([{"sestra_id": sid, "datum": datum, "smena": smena, "odeljenje_id": cilj,
                                             "je_pozajmica": 1, "sati": nova["sati"].iloc[-1]}])], ignore_index=True)
        zasto = f"višak u {od}" if sid in na_slotu else "slobodna"
        out.append({
            "id": f"P{len(out) + 1:03d}", "sestra_id": sid, "od_odeljenja": od, "do_odeljenja": cilj,
            "datum": datum, "smena": smena,
            "razlog": f"{'charge nurse, ' if treba_charge else ''}veza sa {cilj} {k['tezina_veze']}, "
                      f"opterećenje {k['opterecenje']:g}, {zasto}",
            "status": "predlog", "ocena": k["ocena"],
        })
    return out, nepopunjeno


def odobri(pozajmice: pd.DataFrame, pozajmica_id: str, raspored: pd.DataFrame, veze: pd.DataFrame, korak: float = 0.05):
    """README 6: status → odobreno, raspored dobija odeljenje i je_pozajmica=1, veza u grafu jača.
    Vraća (pozajmice, raspored, veze); sestra bez smene te smene dobija novi red (kolona `sati` se tada ne popunjava)."""
    pozajmice = pozajmice.copy()
    p = pozajmice[pozajmice["id"] == pozajmica_id].iloc[0]
    pozajmice.loc[pozajmice["id"] == pozajmica_id, "status"] = "odobreno"
    raspored = raspored.reset_index(drop=True)
    m = (raspored["sestra_id"] == p.sestra_id) & (raspored["datum"] == p.datum) & (raspored["smena"] == p.smena)
    if m.any():
        raspored.loc[m, ["odeljenje_id", "je_pozajmica"]] = [p.do_odeljenja, 1]
    else:
        raspored.loc[len(raspored), ["sestra_id", "datum", "smena", "odeljenje_id", "je_pozajmica"]] = [
            p.sestra_id, p.datum, p.smena, p.do_odeljenja, 1]
    return pozajmice, raspored, ojacaj_vezu(veze, p.sestra_id, p.do_odeljenja, p.datum, korak)
