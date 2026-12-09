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


def ucitaj_pravila() -> dict[str, float]:
    df = _ucitaj("pravila.csv")
    return {k: float(v) for k, v in zip(df["kljuc"], df["vrednost"])}
