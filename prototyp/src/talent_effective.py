"""TIP-0004: oddzielny, append-only rejestr publikacji używanych w rozliczeniach.

Nie modyfikuje kotwic badawczych. Kurs miesiąca M (od I 2027) jest ostatnim
odczytem faktycznie ogłoszonym PRZED pierwszym dniem M w strefie Europe/Warsaw.
Zapisane publikacje nie są zastępowane ani antydatowane; brak nowej oznacza
kontynuację poprzedniego kursu przez cały miesiąc. JSON z publicznego repo
jest źródłem. `values` zawiera zamrożone już rozpoczęte okresy; nowe
przypisania od 1. dnia miesiąca można wyliczyć z tych samych publikacji.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import os
import re
import subprocess
import tempfile
from datetime import date, datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "prototyp/data/processed"
REGISTRY = "talent_effective.json"
PUBLISHED = "talent_published.json"
ANCHORS = "talent_anchors.json"
CSV = "talent_anchors.csv"
FIRST_MONTH = "2027-01"
WARSAW = ZoneInfo("Europe/Warsaw")


def month_key(value: str) -> str:
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", value):
        raise ValueError(f"Nieprawidłowy miesiąc: {value!r}")
    date.fromisoformat(value + "-01")
    return value


def day_key(value: str) -> str:
    if not isinstance(value, str) or date.fromisoformat(value).isoformat() != value:
        raise ValueError(f"Nieprawidłowy dzień publikacji: {value!r}")
    return value


def next_month(month: str) -> str:
    d = date.fromisoformat(month_key(month) + "-01")
    return (d.replace(day=28) + timedelta(days=4)).replace(day=1).isoformat()[:7]


def warsaw_today() -> date:
    return datetime.now(WARSAW).date()


def scaled(value: Any) -> int:
    """Wartości w tysięcznych częściach punktu indeksu, bez binarnego błędu."""
    return int((Decimal(str(value)) * 1000).quantize(Decimal(1), rounding=ROUND_HALF_UP))


def readings_from_files(anchors_text: str, csv_text: str) -> dict[str, tuple[int, int]]:
    anchors = json.loads(anchors_text, parse_float=Decimal)
    rows = csv.DictReader(io.StringIO(csv_text))
    readings: dict[str, tuple[int, int]] = {}
    for row in rows:
        month = row[rows.fieldnames[0]]
        if month in anchors:
            anchor = scaled(anchors[month])
            if scaled(row["A"]) != anchor:
                raise ValueError(f"Niespójna kotwica CSV/JSON: {month}")
            readings[month] = (scaled(row["I_c"]), anchor)
    return readings


def data_readings(path: Path = DATA) -> dict[str, tuple[int, int]]:
    return readings_from_files((path / ANCHORS).read_text(), (path / CSV).read_text())


def validate_registry(registry: dict, readings: dict | None = None,
                      *, published: set[str] | None = None,
                      require_latest: bool = True, today: date | None = None) -> None:
    if registry.get("firstMonth") != FIRST_MONTH:
        raise ValueError("Nie wolno przesuwać prospektywnego początku TIP-0004")
    entries = registry.get("publications")
    if not isinstance(entries, list) or not entries:
        raise ValueError("Brak udokumentowanych publikacji w rejestrze")
    previous_date = ""
    previous_month = ""
    today_limit = today.isoformat() if today else None
    for p in entries:
        m = month_key(p.get("observationMonth"))
        d = day_key(p.get("publishedOn"))
        if m >= d[:7] or m <= previous_month or d < previous_date:
            raise ValueError(f"Publikacja niedozwolona, powtórzona lub antydatowana: {m}, {d}")
        if today_limit and d > today_limit:
            raise ValueError(f"Przyszła data publikacji: {d}")
        if any(type(p.get(k)) is not int or p[k] <= 0 for k in ("price", "anchor")):
            raise ValueError(f"Nieprawidłowa wartość publikacji {m}")
        if not isinstance(p.get("evidence"), str) or not p["evidence"].strip():
            raise ValueError(f"Brak śladu publikacji {m}")
        if readings is not None and readings.get(m) != (p["price"], p["anchor"]):
            raise ValueError(f"Rejestr niezgodny z opublikowaną kotwicą {m}")
        if published is not None and m not in published:
            raise ValueError(f"Kotwicy {m} brak w rejestrze talent_published.json")
        previous_date, previous_month = d, m
    values = registry.get("values")
    if not isinstance(values, dict):
        raise ValueError("Nieprawidłowy rejestr miesięcy obowiązywania")
    for key, frozen in values.items():
        m = month_key(key)
        if m < FIRST_MONTH or (today_limit and m > today_limit[:7]):
            raise ValueError(f"Niedozwolony okres zamrożenia: {m}")
        if frozen != _reading_from_publications(registry, m):
            raise ValueError(f"Zamrożona wartość {m} jest niespójna z historyczną publikacją")
    if _reading_from_publications(registry, FIRST_MONTH) is None:
        raise ValueError("Brak potwierdzonego odczytu przed startem 2027-01")
    if require_latest and published is not None and previous_month != max(published):
        raise ValueError("Nowsze kotwice bez zarejestrowanej daty publikacji; nie buduj/publikuj strony")


def _reading_from_publications(registry: dict, month: str) -> dict | None:
    """Kurs wyznaczony ścisłym odcięciem przed początkiem miesiąca."""
    m = month_key(month)
    if m < registry["firstMonth"]:
        return None
    cutoff = m + "-01"
    candidates = (p for p in registry["publications"] if p["publishedOn"] < cutoff)
    result = max(candidates, key=lambda p: (p["publishedOn"], p["observationMonth"]), default=None)
    return dict(result) if result else None


def effective_reading(registry: dict, month: str) -> dict | None:
    """Zachowuje wartość utrwaloną, inaczej wylicza ją według publikacji."""
    m = month_key(month)
    if m < registry["firstMonth"]:
        return None
    if m in registry["values"]:
        return dict(registry["values"][m])
    return _reading_from_publications(registry, m)


def freeze_started(registry: dict, today: date) -> dict:
    """Dopisz brakujące już rozpoczęte miesiące, nigdy nie zamrażaj zapowiedzi."""
    values = dict(registry["values"])
    m = registry["firstMonth"]
    current = today.isoformat()[:7]
    while m <= current:
        if m not in values:
            reading = _reading_from_publications(registry, m)
            if reading is None:
                raise ValueError(f"Nie ma potwierdzonego odczytu na {m}")
            values[m] = reading
        m = next_month(m)
    return {"firstMonth": registry["firstMonth"], "publications": registry["publications"], "values": values}


def load_registry(path: Path = DATA, *, today: date | None = None,
                  require_latest: bool = True) -> dict:
    registry = json.loads((path / REGISTRY).read_text())
    published = set(json.loads((path / PUBLISHED).read_text()))
    validate_registry(registry, data_readings(path), published=published,
                      require_latest=require_latest, today=today or warsaw_today())
    return registry


def build_view(registry: dict, today: date | None = None) -> dict:
    """Materializacja rozpoczętych miesięcy, bez zmiany zapisanego rejestru.

    Następny miesiąc jest osobno zapowiedzią, może zmienić się do północy
    rozpoczynającej ten miesiąc. Klient potrafi sam ustalić rozpoczęty okres.
    """
    today = today or warsaw_today()
    result = freeze_started(registry, today)
    candidate = next_month(today.isoformat()[:7])
    upcoming = _reading_from_publications(registry, candidate)
    return {**result, "announced": ({"month": candidate, **upcoming} if upcoming else None)}


def append_publications(registry: dict, before: set[str], after: set[str],
                        readings: dict[str, tuple[int, int]], publication_day: date,
                        evidence: str) -> dict:
    """Tylko nowo obliczone kotwice z bieżącego cyklu; stary rejestr nie może być zaległy.

    Gdy wcześniejsza publikacja była nieudokumentowana, zatrzymujemy cykl,
    zamiast przypisywać tej kotwicy dzisiejszą lub nominalną datę.
    """
    validate_registry(registry, readings, published=before, today=publication_day)
    if not before <= after:
        raise ValueError("Nie wolno usuwać wcześniej opublikowanych miesięcy")
    entries = list(registry["publications"])
    latest = max(before)
    for m in sorted(after - before):
        if m != next_month(latest):
            raise ValueError(f"Nieciągła nowa publikacja: {m}")
        if m not in readings:
            raise ValueError(f"Brak obliczonego odczytu {m}")
        price, anchor = readings[m]
        entries.append({"observationMonth": m, "publishedOn": publication_day.isoformat(),
                        "anchor": anchor, "price": price, "evidence": evidence})
        latest = m
    result = {"firstMonth": registry["firstMonth"], "publications": entries, "values": dict(registry["values"])}
    result = freeze_started(result, publication_day)
    validate_registry(result, readings, published=after, today=publication_day)
    return result


def head_text(filename: str, ref: str = "HEAD") -> str:
    relative = (DATA / filename).relative_to(ROOT).as_posix()
    return subprocess.check_output(["git", "show", f"{ref}:{relative}"], cwd=ROOT, text=True)


def write_atomic(path: Path, value: dict) -> None:
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as handle:
        temp = Path(handle.name)
        json.dump(value, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    try:
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)


def register(evidence: str | None = None) -> None:
    """Uruchamiać po talent_update.py w cyklu publikacji (dry-run może symulować)."""
    evidence = evidence or (f"https://github.com/{os.environ['GITHUB_REPOSITORY']}/actions/runs/{os.environ['GITHUB_RUN_ID']}"
                            if os.environ.get("GITHUB_REPOSITORY") and os.environ.get("GITHUB_RUN_ID") else None)
    if not evidence:
        raise ValueError("Brak śladu cyklu: użyj workflow publikacji albo --evidence")
    registry = load_registry(require_latest=False)
    before = set(json.loads(head_text(PUBLISHED)))
    after = set(json.loads((DATA / PUBLISHED).read_text()))
    old_readings = readings_from_files(head_text(ANCHORS), head_text(CSV))
    readings = data_readings()
    if any(readings.get(m) != reading for m, reading in old_readings.items()):
        raise ValueError("Wykryto zmianę historycznych odczytów, publikacja przerwana")
    if registry != json.loads(head_text(REGISTRY)):
        raise ValueError("Rejestr przed dopisaniem różni się od HEAD; nie dopisuj do ręcznie zmienionej historii")
    result = append_publications(registry, before, after, readings, warsaw_today(), evidence)
    if result == registry:
        print("Brak nowych publikacji do zarejestrowania")
        return
    write_atomic(DATA / REGISTRY, result)
    print(f"Rejestr publikacji: {len(result['publications']) - len(registry['publications'])} nowych odczytów; "
          f"{len(result['values']) - len(registry['values'])} nowych zamrożonych miesięcy; "
          f"ostatni odczyt ogłoszony {result['publications'][-1]['publishedOn']}")


def verify_for_publish(base_ref: str = "HEAD") -> None:
    """Przed commitem/push sprawdź append-only oraz datę faktycznego cyklu.

    Publiczne main jest źródłem publikacji; nie stemplujemy datą planowaną.
    Nie zezwalamy na start wysłania nowej publikacji przy zmianie daty (bufor
    15 min), aby nie przypisać kotwicy do minionego dnia/miesiąca.
    """
    registry = load_registry()
    previous = json.loads(head_text(REGISTRY, base_ref))
    old = previous["publications"]
    if registry["firstMonth"] != previous["firstMonth"] or registry["publications"][:len(old)] != old:
        raise ValueError("Naruszenie append-only rejestru")
    if any(registry["values"].get(month) != reading for month, reading in previous["values"].items()):
        raise ValueError("Naruszenie już zamrożonych wartości")
    new = registry["publications"][len(old):]
    if new:
        now = datetime.now(WARSAW)
        if any(p["publishedOn"] != now.date().isoformat() for p in new):
            raise ValueError("Data publikacji zmieniła się podczas cyklu, uruchom go od nowa")
        if (now.hour, now.minute) >= (23, 45):
            raise ValueError("Za blisko północy czasu warszawskiego; ponów cykl po północy")
    print("Rejestr gotowy do publikacji, historia zachowana")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("verify", "register", "verify-for-publish"))
    parser.add_argument("--evidence", help="Udokumentowany ślad ręcznie przygotowanej publikacji")
    parser.add_argument("--base-ref", default="HEAD", help="Punkt odniesienia do kontroli append-only")
    args = parser.parse_args()
    if args.action == "verify":
        registry = load_registry()
        print(f"OK: {len(registry['publications'])} publikacji, początek {registry['firstMonth']}")
    elif args.action == "register":
        register(args.evidence)
    else:
        verify_for_publish(args.base_ref)


if __name__ == "__main__":
    main()
