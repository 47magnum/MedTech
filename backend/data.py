"""Sav pristup CSV fajlovima ide kroz ovaj modul (AGENTS.md, deo 4)."""
from pathlib import Path

import pandas as pd

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def _ucitaj(ime: str, **kw) -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / ime, **kw)


def ucitaj_sestre() -> pd.DataFrame:
    return _ucitaj("sestre.csv", dtype={"id": str, "maticno_odeljenje_id": str})


def ucitaj_raspored() -> pd.DataFrame:
    return _ucitaj(
        "raspored.csv",
        dtype={"sestra_id": str, "odeljenje_id": str},
        parse_dates=["datum"],
    )


def ucitaj_veze() -> pd.DataFrame:
    return _ucitaj("veze.csv", dtype={"sestra_id": str, "odeljenje_id": str})


def ucitaj_pravila() -> dict:
    """Brojevi postaju float, ostalo (npr. demo_danas) ostaje tekst."""
    def broj(v):
        try:
            return float(v)
        except ValueError:
            return v
    df = _ucitaj("pravila.csv", dtype=str)
    return {k: broj(v) for k, v in zip(df["kljuc"], df["vrednost"])}


def ucitaj_odeljenja() -> pd.DataFrame:
    return _ucitaj("odeljenja.csv", dtype={"id": str}, keep_default_na=False)


def ucitaj_veze_odeljenja() -> pd.DataFrame:
    return _ucitaj("veze_odeljenja.csv", dtype={"od_id": str, "do_id": str})


def ucitaj_dostupnost() -> pd.DataFrame:
    return _ucitaj("dostupnost.csv", dtype={"sestra_id": str})


def ucitaj_dostupnost_dani() -> pd.DataFrame:
    return _ucitaj("dostupnost_dani.csv", dtype={"sestra_id": str}, parse_dates=["datum"])


def ucitaj_pacijenti_istorija() -> pd.DataFrame:
    return _ucitaj("pacijenti_istorija.csv", parse_dates=["datum"])


def ucitaj_izmene_menadzera() -> pd.DataFrame:
    return _ucitaj("izmene_menadzera.csv", parse_dates=["datum"])


def ucitaj_pozajmice() -> pd.DataFrame:
    return _ucitaj("pozajmice.csv", parse_dates=["datum"])


def sacuvaj(ime: str, df: pd.DataFrame) -> None:
    """Upis jedne tabele (npr. sacuvaj('pozajmice.csv', df)), samo kroz ovaj modul."""
    putanja = DATA_DIR / ime
    crlf = putanja.exists() and b"\r\n" in putanja.read_bytes()[:4096]
    df.to_csv(putanja, index=False, lineterminator="\r\n" if crlf else "\n")
