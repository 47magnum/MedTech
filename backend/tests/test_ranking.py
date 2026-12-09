import pandas as pd

from backend.ranking import rangiraj
from backend.workload import opterecenje, opterecenje_svih

DANAS = "2026-12-09"


def smene(*spec):
    """spec: (datum, smena, je_pozajmica)"""
    return pd.DataFrame(
        columns=["sestra_id", "datum", "smena", "odeljenje_id", "je_pozajmica", "sati"],
        data=[{"sestra_id": "X", "datum": pd.Timestamp(d), "smena": s, "odeljenje_id": "A", "je_pozajmica": p}
         for d, s, p in spec]
    ).astype({"datum": "datetime64[ns]"}).assign(sati=12)


def test_bez_smena_je_nula():
    assert opterecenje(smene(), {}, DANAS)["ocena"] == 0


def test_uzastopne_smene_podizu_ocenu():
    odmorna = smene(("2026-12-01", "dan", 0), ("2026-12-05", "dan", 0))
    umorna = smene(*[(f"2026-12-0{d}", "dan", 0) for d in range(5, 10)])
    a, b = opterecenje(odmorna, {}, DANAS), opterecenje(umorna, {}, DANAS)
    assert b["uzastopne"] == 5 and a["uzastopne"] == 0
    assert b["ocena"] > a["ocena"]


def test_noc_pa_dan_je_prekrsaj_odmora():
    s = smene(("2026-12-07", "noc", 0), ("2026-12-08", "dan", 0))
    assert opterecenje(s, {}, DANAS)["odmor_prekrsaja"] == 1


def test_overtime_i_pozajmice():
    # 5 smena u istoj nedelji = 60 h → 20 h preko limita
    s = smene(*[(f"2026-12-0{d}", "dan", 1) for d in range(1, 6)])
    o = opterecenje(s, {}, DANAS)
    assert o["overtime_h_mesec"] == 20 and o["pozajmice_mesec"] == 5


def test_ranking_zaobilazi_opterecenu_sestru():
    # README primer: Marko (0.8) preopterećen, Ana (0.6) odmorna → Ana prva
    veze = pd.DataFrame([
        {"sestra_id": "ANA", "odeljenje_id": "ICU", "tezina": 0.6},
        {"sestra_id": "MARKO", "odeljenje_id": "ICU", "tezina": 0.8},
        {"sestra_id": "ANA", "odeljenje_id": "MEDSURG", "tezina": 1.0},
    ])
    opt = {"ANA": {"ocena": 10.0, "u_crvenom": False}, "MARKO": {"ocena": 90.0, "u_crvenom": True}}
    r = rangiraj("ICU", veze, opt)
    assert [x["sestra_id"] for x in r] == ["ANA", "MARKO"]
    assert r[0]["ocena"] == 0.55


def test_ranking_izostavlja_maticne_sestre():
    veze = pd.DataFrame([{"sestra_id": "N1", "odeljenje_id": "ICU", "tezina": 1.0}])
    assert rangiraj("ICU", veze, {"N1": {"ocena": 0, "u_crvenom": False}}, maticna={"N1": "ICU"}) == []


def test_opterecenje_svih_ukljucuje_sestre_bez_smena():
    raspored = smene(("2026-12-09", "dan", 0)).assign(sestra_id="A")
    r = opterecenje_svih(raspored, {}, DANAS, sestra_ids=["A", "B"])
    assert r["B"]["ocena"] == 0 and r["A"]["ocena"] > 0
