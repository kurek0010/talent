# Instrukcje dla agentów pracujących w tym repozytorium

## Architektura strony — ZASADA NADRZĘDNA

Wszystkie pliki HTML w korzeniu generuje **builder**: `prototyp/src/build_strona.py`.

**NIGDY nie edytuj bezpośrednio wygenerowanych HTML.** Ich kompletna lista: `python prototyp/src/build_strona.py --list-outputs`. Specyfikacja i instrukcja dla agenta również mają teraz źródła w Markdown.

Zamiast tego edytuj źródła opisane w [strona/README.md](strona/README.md) i uruchom builder:

| Chcesz zmienić | Edytuj |
|---|---|
| teksty strony głównej | `strona/glowna/*.md` |
| „Jak działa Talent” (lead i pełny artykuł) | `strona/artykuly/jak-dziala-talent.md` — marker `<!-- czytaj-dalej -->` |
| układ strony głównej / wspólny styl | `prototyp/src/strona_glowna.html` / `prototyp/src/strona_szablon.html` |
| tekst / układ kalkulatora | `strona/kalkulatory/*.md` / `prototyp/src/kalkulator_szablon.html` |
| artykuły, FAQ, metodologia | `strona/artykuly/`, `strona/pytania-i-odpowiedzi/`, `strona/metodologia/` |
| opisy badań i TIP | `materialy/` (opublikowane źródła), `TIP/README.md` |
| lista wyjść i linki wewnętrzne | słowniki `DOCS`, `HOME_SOURCES`, `CALCULATOR_SOURCES` w `build_strona.py`; nowe źródło poza `strona/` dodaj też do `paths` w `.github/workflows/przebudowa_strony.yml` |
| wykresy/dane | skrypty w `prototyp/src/` (aktualizują `data/processed/`) |

Po zmianach: `cd prototyp && python src/build_strona.py`. Builder wypełnia markery danych i kodu z szablonów, w tym `__CONTRACT_CORE__` (czysta matematyka `kalkulator_core.js`) i `__CONTRACT_SCRIPT__` (adapter UI `kalkulator_umowy.js`).

## Zasady merytoryczne projektu (obowiązują też agentów)

1. **Kod jest metodologią.** Zmiany formuły Talenta wyłącznie przez proces TIP (`TIP/README.md`): nazwij problem → zaproponuj → przetestuj na danych → dopiero zmień regułę. Nigdy nie zmieniaj formuły „przy okazji".
2. **Nigdy wstecz.** Opublikowane wartości i wyniki raportów nie są przeliczane po cichu; poprawki wchodzą jako nowe wersje z uzasadnieniem. Od I 2027 [TIP-0004](TIP/TIP-0004-staly-kurs-miesieczny.md) ustala stały kurs całego miesiąca: ostatnia publikacja sprzed jego początku, przy opóźnieniu ostatnia znana wartość. `talent_effective.json` jest odrębnym rejestrem append-only; miesiąc obserwacji, ogłoszenia i obowiązywania muszą być rozróżniane. Przed I 2027 zachowujemy dotychczasową symulację historyczną.
3. **Dane wejściowe:** rejestr źródeł i kaskady awaryjne w `POLITYKA_danych_v0.1.md`. Migawki danych w `prototyp/data/raw/` mają charakter dokumentacyjny — nie nadpisuj ich bez odnotowania daty pobrania.
4. **Liczby w dokumentach** pochodzą z konkretnych skryptów (`regret_*.py`, `talent_daily.py` itd.) — zmieniając skrypt, sprawdź, które dokumenty cytują jego wyniki.
5. `prototyp/.env` zawiera klucz API — nigdy nie commitować (jest w .gitignore).

## Podział ról (umowa projektu)

Utrzymanie strony i kodu: wybrany przez autora agent programistyczny (np. Codex lub Claude Code). Treści i decyzje metodologiczne uzgadniamy z autorem. Wspólny styk to builder i pliki `.md`. Nie powtarzaj ogólnego statusu projektu badawczego poza początkiem strony głównej; nie usuwaj informacji o szacunkach i ograniczeniach symulacji.

## Aktualizacja miesięczna

Kotwica: cykl 25. dnia miesiąca wg `INSTRUKCJA_aktualizacji.md`. Aktualizator dopisuje kotwice po ostatnim miesiącu z `talent_published.json`. `talent_daily.py` zapisuje tylko w `prototyp/data/research/`. Próby prospektywne TIP-0003 zapisują oddzielne pliki w `prototyp/data/prospektywny-test/`.
Od 2026-07-09 dzieje się automatycznie: GitHub Action `.github/workflows/publikacja_kotwicy.yml` (fetch_gus.py → talent_update.py → talent_effective.py register → build_strona.py → verify-for-publish → commit i push), z dodatkową weryfikacją rejestru bezpośrednio przed pushem. Ręczne uruchomienie i wyłączenie opisano w `INSTRUKCJA_aktualizacji.md` → „Automatyzacja". Nowa zasada kursu nie zmienia matematycznej definicji kotwicy.
Osobny GitHub Action, `.github/workflows/przebudowa_strony.yml`, przebudowuje stronę automatycznie po pushu do `main`, który zmienia źródło Markdown, szablon, skrypt kalkulatora, rejestr lub builder — patrz `INSTRUKCJA_aktualizacji.md` → „Automatyzacja". Przed zakończeniem uruchom testy opisane w [prototyp/README.md](prototyp/README.md), odnotuj postęp w [planie kontynuacji](PLAN_KONTYNUACJI.md) i uzyskaj zgodę autora przed publikacją.
