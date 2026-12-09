"""API testovi nad kopijom data/ (upisi ne diraju prave CSV-ove)."""
import shutil

import pytest
from fastapi.testclient import TestClient

from backend import data, main


@pytest.fixture
def c(tmp_path, monkeypatch):
    shutil.copytree(data.DATA_DIR, tmp_path / "d")
    monkeypatch.setattr(data, "DATA_DIR", tmp_path / "d")
    main._kes.clear()
    main._opt_kes.clear()
    return TestClient(main.app)


def ids(res):
    return {(p["sestra_id"], p["do_odeljenja"]) for p in res["predlozi"]}


def test_kalendar_sestre(c):
    r = c.get("/sestra/N001/kalendar", params={"od": "2026-12-14", "do": "2026-12-20"}).json()
    assert r["broj_smena"] == len(r["smene"]) and r["sati"] == 12 * r["broj_smena"]
    assert {"datum", "smena", "odeljenje", "je_pozajmica", "pocetak", "kraj"} <= r["smene"][0].keys()


def test_dostupnost_upis_i_citanje(c):
    body = {"nedelja_od": "2026-12-14", "broj_smena_zeli": 4, "preferencija": "noc",
            "dani": [{"datum": "2026-12-16", "status": "ne_moze"}]}
    assert c.put("/sestra/N001/dostupnost", json=body).status_code == 200
    r = c.get("/sestra/N001/dostupnost").json()
    assert (r["broj_smena_zeli"], r["preferencija"], r["dani"]) == (4, "noc", [{"datum": "2026-12-16", "status": "ne_moze"}])
    body["dani"] = [{"datum": "2026-12-30", "status": "ne_moze"}]
    assert c.put("/sestra/N001/dostupnost", json=body).status_code == 422


def test_preporuke_i_detalji(c):
    r = c.get("/menadzer/preporuke", params={"odeljenje_id": "PCU"}).json()
    assert {x["odeljenje_id"] for x in r} == {"PCU"}
    d = c.get("/menadzer/smena", params={"odeljenje_id": "PCU", "datum": "2026-12-15", "smena": "dan"}).json()
    assert d["preporuka"] == "+1" and d["prognoza_pacijenata"] == 14 and [p["sestra_id"] for p in d["predlozi"]] == ["N001"]
    assert c.get("/menadzer/smena", params={"odeljenje_id": "PED", "datum": "2026-12-15", "smena": "dan"}).status_code == 200


def test_izmena_preracunava_i_brise(c):
    izm = {"odeljenje_id": "PCU", "datum": "2026-12-15", "smena": "dan", "potrebno_sestara": 6}
    d = c.put("/menadzer/izmena", json=izm).json()
    assert d["preporuka"] == "+2" and {p["sestra_id"] for p in d["predlozi"]} == {"N001", "N003"}
    d = c.put("/menadzer/izmena", json={k: v for k, v in izm.items() if k != "potrebno_sestara"}).json()
    assert d["preporuka"] == "+1" and d["izmena"] is None


def test_odobri_menja_raspored_metrike_i_zastarele_id(c):
    p = c.get("/menadzer/predlozi").json()
    assert {("N001", "PCU"), ("N004", "MED_SURG")} <= ids(p) and len(p["predlozi"]) == 7 and len(p["nepopunjeno"]) == 1
    pid = next(x["id"] for x in p["predlozi"] if x["sestra_id"] == "N001")
    assert c.post(f"/menadzer/predlozi/{pid}/odobri").status_code == 200
    assert c.post(f"/menadzer/predlozi/{pid}/odobri").status_code == 409  # već odobren
    smene = c.get("/sestra/N001/kalendar", params={"od": "2026-12-15", "do": "2026-12-15"}).json()["smene"]
    assert smene[0]["odeljenje_id"] == "PCU" and smene[0]["je_pozajmica"]
    m = c.get("/metrike").json()
    assert m["posle"]["smene_sa_manjkom"] == m["pre"]["smene_sa_manjkom"] - 1


def test_odbijen_predlog_se_ne_vraca(c):
    p = c.get("/menadzer/predlozi").json()
    pid = next(x["id"] for x in p["predlozi"] if x["sestra_id"] == "N001")
    assert ("N001", "PCU") not in ids(c.post(f"/menadzer/predlozi/{pid}/odbij").json())


def test_opterecenje_sortirano(c):
    o = [x["ocena"] for x in c.get("/menadzer/opterecenje").json()]
    assert o == sorted(o, reverse=True) and len(o) == 212


def test_upis_ne_brise_tudje_redove_i_cuva_kraj_reda(c):
    f = data.DATA_DIR / "dostupnost.csv"
    f.write_bytes(f.read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n"))  # originalni podaci su \r\n
    pre = data.ucitaj_dostupnost()
    pre_dani = data.ucitaj_dostupnost_dani()
    body = {"nedelja_od": "2026-12-14", "broj_smena_zeli": 5, "preferencija": "dan", "dani": []}
    assert c.put("/sestra/N013/dostupnost", json=body).status_code == 200
    posle = data.ucitaj_dostupnost()
    assert set(pre["sestra_id"]) == set(posle["sestra_id"]) and len(posle) == len(pre)
    ostali = lambda df: df[df["sestra_id"] != "N013"].sort_values(list(df.columns)).reset_index(drop=True)
    assert ostali(data.ucitaj_dostupnost_dani()).equals(ostali(pre_dani))
    assert f.read_bytes().count(b"\r\n") == len(posle) + 1


def test_dve_izmene_menadzera_ostaju_obe(c):
    for oid in ("PCU", "ICU"):
        c.put("/menadzer/izmena", json={"odeljenje_id": oid, "datum": "2026-12-15", "smena": "dan", "potrebno_sestara": 6})
    c.put("/menadzer/izmena", json={"odeljenje_id": "PCU", "datum": "2026-12-15", "smena": "dan", "potrebno_sestara": 7})
    izm = data.ucitaj_izmene_menadzera()
    assert sorted(zip(izm["odeljenje_id"], izm["potrebno_sestara"])) == [("ICU", 6), ("PCU", 7)]
