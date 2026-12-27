# Jak edytować stronę Talent

Teksty są w plikach Markdown. Każdy artykuł ma jedno kanoniczne źródło i jedno miejsce edycji. Nie edytuj HTML w korzeniu repozytorium: są generowane automatycznie.

## Strona główna

- [01 — wprowadzenie](glowna/01-wprowadzenie.md)
- [02 — Jak działa Talent](artykuly/jak-dziala-talent.md): pełny artykuł; wszystko przed `<!-- czytaj-dalej -->` jest leadem na stronie głównej. Nie usuwaj markera.
- [03 — wartość](glowna/03-wartosc.md): podpis wykresu z miesiącem obserwacji i datą ogłoszenia; markery `__ANCHORFOR__` i `__UPDATED__` uzupełnia generator. Przelicznik i kalkulator korzystają z kursu obowiązującego od I 2027 z rejestru `prototyp/data/processed/talent_effective.json`. Nie wpisuj odczytów ręcznie.
- [04 — przelicznik](glowna/04-przelicznik.md) i [objaśnienie](glowna/04a-przelicznik-objasnienie.md)
- [05 — kalkulatory](glowna/05-kalkulatory.md), [06 — zastosowania](glowna/06-zastosowania.md), [07 — badania](glowna/07-badania.md), [08 — metoda](glowna/08-metodologia.md), [09 — stopka](glowna/09-stopka.md)

## Osobne artykuły

- [Jak działa Talent](artykuly/jak-dziala-talent.md) → `jak-dziala.html`
- [Wprowadzenie i zastosowania](artykuly/wprowadzenie.md) → `wprowadzenie.html`
- [Przykłady waloryzacji](artykuly/przyklady_waloryzacji.md) → `przyklady_waloryzacji.html`
- [Pożyczka w Talentach](artykuly/pozyczka_w_talentach.md) → `pozyczka_w_talentach.html`
- [Najczęściej zadawane pytania](pytania-i-odpowiedzi/faq.md) → `faq.html`

## Kalkulator waloryzacji umowy

Wszystkie fragmenty na `kalkulator.html`:

- [wprowadzenie](kalkulatory/wprowadzenie.md)
- [faktura](kalkulatory/faktura.md)
- [pożyczki archiwalne](kalkulatory/pozyczki-archiwalne.md)
- [pożyczka – rozliczenie spłat](kalkulatory/pozyczka.md)

## Metodologia

- [Whitepaper](metodologia/whitepaper.md) → `whitepaper.html`
- [Reguła publikacyjna](metodologia/regula_publikacyjna.md) → `regula_publikacyjna.html`
- [Specyfikacja obliczeń](metodologia/specyfikacja.md) → `specyfikacja.html`
- [Instrukcja odtworzenia obliczeń](metodologia/dla_agenta.md) → `dla_agenta.html`
- [Rejestr TIP](../TIP/README.md) → `tip.html`; [TIP-0004](../TIP/TIP-0004-staly-kurs-miesieczny.md) opisuje od I 2027 stały kurs rozliczeniowy przez cały miesiąc.

## Badania (kanoniczne dokumenty pozostają w materialy/)

- [Talent wobec kredytów i obligacji – ciężar spłaty](../materialy/wyniki_finansowania.md) → `wyniki_finansowania.html`; [załączniki CSV i wykresy](../materialy/badanie-finansowania/README.md)
- [Polska i kryzysy](../materialy/wyniki_kruche_gospodarki.md)
- [USA](../materialy/wyniki_test_stulecia_usa.md)
- [Eksperyment PL–US](../materialy/wyniki_talent_dwustronny.md)
- [Walidacja wag](../materialy/walidacja_wag_talenta.md)
- [Porównanie kandydatów wraz z AUV – archiwum](../materialy/wyscig_kandydatow.md)

Przy redakcji zachowuj decyzję autora: ogólny status „Projekt badawczy” tylko w pierwszym wierszu strony głównej; odróżniaj historyczną rekonstrukcję do XII 2026 od nowej reguły obowiązywania kursu. Przy edycji odnośników w Markdown używaj ścieżek względnych względem edytowanego pliku. Builder przekształca odnośniki do opublikowanych plików Markdown na właściwe adresy HTML. Do technicznego układu, krótkich etykiet UI i skryptów służą pliki w `../prototyp/src/`. Wzory matematyczne zapisuj w LaTeX: `$$...$$` dla osobnych równań i `\(...\)` w zdaniu. Generator osadza je jako MathML, dzięki czemu wyświetlają się bez zewnętrznych skryptów. Bloki kodu zostaw dla poleceń, pseudokodu i danych.

Przebudowa w katalogu głównym repozytorium: `python prototyp/src/build_strona.py` (po zainstalowaniu zależności, zgodnie z [README](../README.md)). `--list-sources` wypisuje wszystkie użyte źródła Markdown, a `--list-outputs` – wygenerowane HTML. Zmiany lokalne wymagają osobnego zatwierdzenia przed publikacją.
