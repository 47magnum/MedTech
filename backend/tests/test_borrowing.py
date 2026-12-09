"""Demo scenario iz data/README.md nad pravim CSV-ovima."""
import pandas as pd
import pytest

from backend import data
from backend.borrowing import odobri, predlozi
from backend.graph import graf_odeljenja, moze_da_primi, ojacaj_vezu
from backend.recommendations import preporuke
from backend.workload import dodaj_sate

DATUMI = list(pd.date_range("2026-12-14", "2026-12-20"))


@pytest.fixture(scope="module")
def ctx():
    o, pr = data.ucitaj_odeljenja(), data.ucitaj_pravila()
    return dict(
        o=o, pr=pr, r=dodaj_sate(data.ucitaj_raspored(), o), sestre=data.ucitaj_sestre(),
        veze=data.ucitaj_veze(), graf=graf_odeljenja(data.ucitaj_veze_odeljenja()),
        dani=data.ucitaj_dostupnost_dani(), ist=data.ucitaj_pacijenti_istorija(),
        izm=data.ucitaj_izmene_menadzera(),
    )


def pokreni(c, izm=None):
    rec = preporuke(c["o"], c["ist"], c["r"], c["sestre"], c["izm"] if izm is None else izm, DATUMI)
    return rec, *predlozi(rec, c["r"], c["sestre"], c["veze"], c["graf"], c["dani"], c["pr"], c["pr"]["demo_danas"])


def test_preporuke_su_samo_namerno_ubacene(ctx):
    rec, *_ = pokreni(ctx)
    ne_ok = {(x["odeljenje_id"], x["datum"].day, x["smena"]): x["preporuka"] for x in rec if x["preporuka"] != "OK"}
    assert ne_ok == {
        ("PCU", 15, "dan"): "+1", ("ICU", 15, "dan"): "-1 je u redu", ("ED", 15, "dan"): "-1 je u redu",
        ("MED_SURG", 17, "noc"): "+1", ("PCU", 17, "noc"): "-1 je u redu", ("ICU", 17, "dan"): "+1",
        # dodatni parovi +1 / −1 (data/README.md)
        ("PACU", 15, "dan"): "+1", ("AESTH_SURG", 15, "dan"): "-1 je u redu",
        ("PED", 16, "dan"): "+1", ("GYN_OB", 16, "dan"): "-1 je u redu",
        ("REHAB", 17, "noc"): "+1", ("GERI", 17, "noc"): "-1 je u redu",
        ("DAY_HOSP", 18, "dan"): "+1", ("ONCO", 18, "dan"): "-1 je u redu",
        ("MED_SURG", 19, "dan"): "+1", ("ED", 19, "dan"): "-1 je u redu",
    }


def test_greedy_demo(ctx):
    _, p, nep = pokreni(ctx)
    got = {(x["od_odeljenja"], x["do_odeljenja"], x["datum"].day) for x in p}
    assert got == {("ICU", "PCU", 15), ("PCU", "MED_SURG", 17), ("AESTH_SURG", "PACU", 15), ("GYN_OB", "PED", 16),
                   ("GERI", "REHAB", 17), ("ONCO", "DAY_HOSP", 18), ("ED", "MED_SURG", 19)}
    demo = {(x["sestra_id"], x["do_odeljenja"]) for x in p}
    assert {("N001", "PCU"), ("N004", "MED_SURG")} <= demo  # Ana i Jelena iz demo scenarija
    assert [x["odeljenje_id"] for x in nep] == ["ICU"]  # u ICU ne vodi nijedna grana
    assert all(x["sestra_id"] != "N002" for x in p)  # Marko: 4. smena zaredom


def test_pcu_plus_2_daje_ivanu_kao_drugi_predlog(ctx):
    izm = ctx["izm"].copy()
    izm.loc[0] = ["PCU", pd.Timestamp("2026-12-15"), "dan", 6, 1, None]
    _, p, _ = pokreni(ctx, izm)
    assert {x["sestra_id"] for x in p if x["do_odeljenja"] == "PCU"} == {"N001", "N003"}


def test_graf_odeljenja(ctx):
    assert not moze_da_primi(ctx["graf"], "ICU") and moze_da_primi(ctx["graf"], "PCU")
    assert ctx["graf"]["ICU"] == {"PCU": 3.0}  # usmereno


def test_odobri_menja_raspored_i_jaca_vezu(ctx):
    _, p, _ = pokreni(ctx)
    poz = pd.DataFrame(p)
    pid = poz.loc[poz["sestra_id"] == "N001", "id"].iloc[0]  # Ana
    poz2, r2, v2 = odobri(poz, pid, ctx["r"], ctx["veze"])
    assert poz2.loc[poz2["id"] == pid, "status"].iloc[0] == "odobreno"
    red = r2[(r2["sestra_id"] == "N001") & (r2["datum"] == "2026-12-15")]
    assert list(red[["odeljenje_id", "je_pozajmica"]].iloc[0]) == ["PCU", 1]
    stara = ctx["veze"].query("sestra_id == 'N001' and odeljenje_id == 'PCU'").iloc[0]
    nova = v2.query("sestra_id == 'N001' and odeljenje_id == 'PCU'").iloc[0]
    assert nova.tezina == pytest.approx(stara.tezina + 0.05) and nova.broj_smena_tamo == stara.broj_smena_tamo + 1


def test_nova_veza_nastaje_ako_je_nije_bilo(ctx):
    v = ojacaj_vezu(ctx["veze"], "N001", "PED", "2026-12-15")
    assert len(v) == len(ctx["veze"]) + 1
