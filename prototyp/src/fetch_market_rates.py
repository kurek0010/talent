"""Miesięczne stopy rynku międzybankowego 3M dla Polski, w punktach bazowych."""

import argparse
import json
import re
from decimal import Decimal
from pathlib import Path

import requests


URL = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/irt_st_m"
PARAMS = {"lang": "en", "freq": "M", "int_rt": "IRT_M3", "geo": "PL", "sinceTimePeriod": "1996-01"}
OUTPUT = Path(__file__).resolve().parents[1] / "data/processed/pl_interbank_3m.json"


def parse_market_rates(dataset):
    dimensions = dataset["dimension"]
    if dataset["id"] != ["freq", "int_rt", "geo", "time"]:
        raise ValueError("Nieoczekiwany układ danych Eurostatu.")
    for axis in ("freq", "int_rt", "geo"):
        if dimensions[axis]["category"]["index"] != {PARAMS[axis]: 0}:
            raise ValueError(f"Nieoczekiwana kategoria Eurostatu dla {axis}.")
    rates = {}
    for month, position in sorted(dimensions["time"]["category"]["index"].items()):
        value = dataset["value"].get(str(position))
        if value is not None:
            if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", month):
                raise ValueError(f"Nieprawidłowy miesiąc: {month}.")
            rates[month] = round(Decimal(str(value)) * 100)
    if not rates:
        raise ValueError("Eurostat nie zwrócił żadnej obserwacji.")
    return rates


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, help="Odpowiedź API zapisana w pliku JSON.")
    args = parser.parse_args()
    if args.input:
        dataset = json.loads(args.input.read_text())
    else:
        response = requests.get(URL, params=PARAMS, timeout=30)
        response.raise_for_status()
        dataset = response.json()
    rates = parse_market_rates(dataset)
    if OUTPUT.exists():
        previous = json.loads(OUTPUT.read_text())
        if previous.keys() - rates.keys():
            raise ValueError("Odpowiedź Eurostatu nie zawiera wszystkich dotychczasowych miesięcy.")
    temporary = OUTPUT.with_suffix(".tmp")
    temporary.write_text(json.dumps(rates, indent=2) + "\n")
    temporary.replace(OUTPUT)
    print(f"Eurostat, stopy 3M: {len(rates)} miesięcy, {min(rates)} – {max(rates)}.")


if __name__ == "__main__":
    main()
