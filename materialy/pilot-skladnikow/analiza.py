"""Pilotaż cen, płac i dodatkowych wskaźników w PLN. Python 3.10+, bez zależności.

Uruchom python3 analiza.py w katalogu z dane.csv. Cena każdego aktywa
to średnia z 12 miesięcznych poziomów w PLN. Koszyk obejmuje cztery
metale w równych wagach geometrycznych. CPI ma bazę 2015 = 100.
Źródła i ograniczenia są w artykule „Dlaczego tylko ceny i wynagrodzenia?”.
"""

import csv
from collections import defaultdict
from itertools import combinations
from math import isclose, isfinite, log, sqrt
from pathlib import Path
from statistics import mean

METALS = ("Złoto", "Miedź", "Srebro", "Aluminium")
ASSETS = (*METALS, "Akcje USA", "EUR", "USD", "Koszyk metali")


def read_data():
    data = {}
    with Path(__file__).with_name("dane.csv").open(newline="", encoding="utf-8-sig") as file:
        for record in csv.DictReader(file):
            year = int(record.pop("rok"))
            values = {key: float(value) for key, value in record.items() if value}
            if year in data or not all(isfinite(x) and x > 0 for x in values.values()):
                raise ValueError(f"Niepoprawne wartości dla roku {year}")
            basket = (values["Złoto"] * values["Miedź"] * values["Aluminium"] * values["Srebro"]) ** 0.25
            if not isclose(basket, values["Koszyk metali"], rel_tol=1e-10):
                raise ValueError(f"Błąd w koszyku metali w roku {year}")
            data[year] = values
    return data


def variants(first, last):
    c = last["CPI"] / first["CPI"]
    w = last["płaca"] / first["płaca"]
    t = sqrt(c * w)
    yield from {"TLN": t, "CPI": c, "Płace": w, "Nominał": 1.0,
                "CPI 75%": c ** .75 * w ** .25, "CPI 25%": c ** .25 * w ** .75}.items()
    for name in ASSETS:
        x = last[name] / first[name]
        for pct in (5, 10, 20, 100):
            alpha = pct / 100
            yield f"{name} {pct}%", t ** (1 - alpha) * x ** alpha


def report(title, data, pairs, reference="dochód"):
    results = defaultdict(list)
    for a, b in pairs:
        c = data[b]["CPI"] / data[a]["CPI"]
        h = data[b][reference] / data[a][reference]
        for name, r in variants(data[a], data[b]):
            # Porównujemy utratę siły nabywczej i wzrost względnego obciążenia.
            score = 100 * max(0, 1 - r/c, r/h - 1)
            inverse = 100 * max(0, c/r - 1, r/h - 1)
            distance = 100 * max(abs(log(r/c)), abs(log(r/h)))
            results[name].append((score, inverse, distance, a, b))

    print("\n", title, len(pairs))
    print("wariant | maks. zwykłe | średnie zwykłe | maks. odwrotny iloraz | "
          "średnia odległość log | lepsze/gorsze od TLN | najgorszy okres")
    for name, rows in results.items():
        worst = max(rows, key=lambda row: row[0])
        wins = sum(x[0] + 1e-8 < y[0] for x, y in zip(rows, results["TLN"]))
        losses = sum(x[0] > y[0] + 1e-8 for x, y in zip(rows, results["TLN"]))
        print(f"{name} | {worst[0]:.2f} | {mean(x[0] for x in rows):.2f} | "
              f"{max(x[1] for x in rows):.2f} | {mean(x[2] for x in rows):.2f} | "
              f"{wins}/{losses} | {worst[3]}–{worst[4]}")


def main():
    data = read_data()
    pairs = list(combinations(range(2011, 2021), 2)) + list(combinations(range(2021, 2025), 2))
    report("Dochód GUS", data, pairs)
    report("Roczne zmiany dochodu", data, [(a, b) for a, b in pairs if b == a + 1])
    report("Płace 2002–2024", data, list(combinations(range(2002, 2025), 2)), "płaca")
    report("bez 2021–2022", data, [p for p in pairs if p != (2021, 2022)])
    report("tylko 2011–2020", data, [p for p in pairs if p[1] <= 2020])
    report("tylko 2021–2024", data, [p for p in pairs if p[0] >= 2021])


if __name__ == "__main__":
    main()
