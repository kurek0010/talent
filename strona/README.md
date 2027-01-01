# Jak edytować stronę Talent

Teksty są w plikach Markdown. Każdy artykuł ma jedno kanoniczne źródło i jedno miejsce edycji. Nie edytuj HTML w korzeniu repozytorium: są generowane automatycznie.

## Strona główna

- [01 — wprowadzenie o cenach i wynagrodzeniach](glowna/01-wprowadzenie.md) oraz [przykład roczny z odsyłaczami do kalkulatorów](glowna/01a-przyklad.md). W tabeli wyróżniony jest środkowy wiersz.
- [Mieszkanie z pomocą rodziny](glowna/01b-rodzina.md) i [kursy w przykładzie](glowna/01c-splata.md). Suwak pokazuje podział jednej wpłaty w osobnych saldach. Przykład ma własne kursy 5,00 i 5,20 zł. Przy zmianie kwot trzeba zachować spójność z artykułem, szablonem, skryptem strony głównej i testami.
- [02 — Jak działa Talent](artykuly/jak-dziala-talent.md): pełny artykuł; wszystko przed `<!-- czytaj-dalej -->` jest leadem na stronie głównej. Nie usuwaj markera.
- [03 — wartość](glowna/03-wartosc.md): podpis wykresu z miesiącem obserwacji i datą ogłoszenia; markery `__ANCHORFOR__` i `__UPDATED__` uzupełnia generator. Przelicznik i kalkulator korzystają z kursu obowiązującego od I 2027 z rejestru `prototyp/data/processed/talent_effective.json`. Nie wpisuj odczytów ręcznie. [Objaśnienia pod kursem](glowna/03a-kurs.md) zawierają też link do datowanego przykładu historycznego. Wykres wykorzystuje 13, 61 i 121 obserwacji dla 1, 5 i 10 pełnych lat.
- [04 — przelicznik](glowna/04-przelicznik.md) i [objaśnienie](glowna/04a-przelicznik-objasnienie.md)
- [05 — kalkulatory](glowna/05-kalkulatory.md), [06 — zastosowania](glowna/06-zastosowania.md), [07 — badania](glowna/07-badania.md), [ograniczenia i podstawa prawna](glowna/07a-ryzyko.md), [08 — metoda](glowna/08-metodologia.md), [09 — stopka](glowna/09-stopka.md)
- [Oszczędności pożyczkodawcy](glowna/07b-oszczednosci.md) oraz [cel i odsyłacze do wyjaśnień](glowna/08a-cel.md).

## Osobne artykuły

- [Mieszkanie z pomocą rodziny](artykuly/mieszkanie-z-pomoca-rodziny.md) → `mieszkanie-z-pomoca-rodziny.html`
- [Pożyczanie i oszczędzanie](artykuly/pozyczanie-i-oszczedzanie.md) → `pozyczanie-i-oszczedzanie.html`. Znacznik `<!-- kalkulator-oszczednosci -->` wstawia porównanie 13 dziesięcioletnich okresów z [tabeli badania EDO](../materialy/badanie-finansowania/dane/obligacje/wyniki_edo_10l.csv). Pliki interfejsu to `prototyp/src/oszczednosci_szablon.html` i `prototyp/src/oszczednosci.css`. Po zmianie zakresu badania sprawdź liczbę emisji w tekście, builderze i testach.
- [Czym jest wartość?](artykuly/czym-jest-wartosc.md) → `czym-jest-wartosc.html`
- [Dlaczego tylko ceny i wynagrodzenia?](artykuly/dlaczego-ceny-i-place.md) → `dlaczego-ceny-i-place.html`. [Roczne dane](../materialy/pilot-skladnikow/dane.csv), [kod](../materialy/pilot-skladnikow/analiza.py) i [wyniki](../materialy/pilot-skladnikow/wyniki.txt) można sprawdzić bez połączenia z siecią.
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

## Kalkulator rodzinny

W [zestawieniu według osób](kalkulatory/rodzina-osoby.md) każda para występuje po stronie długu jednej osoby i należności drugiej. Salda powstają na podstawie tych samych wpisów co lista pożyczek, również przy oglądaniu historii. Wariant [Ola pożycza siostrze](../kalkulator-rodzinny.html#przyklad-osoby) zachowuje podział pierwszej wpłaty i dodaje pożyczkę 5 200 zł. Jego źródłami są funkcje `example` i `sisterExample` w `prototyp/src/rodzina_core.js`.

Strona `kalkulator-rodzinny.html` korzysta z [wprowadzenia](kalkulatory/rodzina.md), [opisu przykładu Oli](kalkulatory/rodzina-przyklad.md), [zasad zapisu](kalkulatory/rodzina-dane.md) i [objaśnienia sald](kalkulatory/rodzina-zasady.md). Pliki interfejsu znajdują się w `prototyp/src/rodzina_szablon.html`, `rodzina.css` i `rodzina.js`. Moduł `rodzina_core.js` przekazuje każdą pożyczkę do wspólnego kalkulatora umowy. Zachowuje osobną historię ćwiczenia i własnych wpisów. Zmieniając przykład Oli, sprawdź równocześnie suwak, tekst artykułu i testy `test_rodzina.cjs`.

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

Przy redakcji zachowuj decyzję autora: ogólny status „Projekt badawczy” tylko w pierwszym wierszu strony głównej; odróżniaj historyczną rekonstrukcję do XII 2026 od nowej reguły obowiązywania kursu. Przy edycji odnośników w Markdown używaj ścieżek względnych względem edytowanego pliku. Builder przekształca odnośniki do opublikowanych plików Markdown na właściwe adresy HTML. Do technicznego układu, krótkich etykiet UI i skryptów służą pliki w `../prototyp/src/`. Zachowuj identyfikatory dopisane do nagłówków, np. `{#kurs}`. Służą do odsyłania bezpośrednio do uzasadnień. Wzory matematyczne zapisuj w LaTeX: `$$...$$` dla osobnych równań i `\(...\)` w zdaniu. Generator osadza je jako MathML, dzięki czemu wyświetlają się bez zewnętrznych skryptów. Bloki kodu zostaw dla poleceń, pseudokodu i danych.

Przebudowa w katalogu głównym repozytorium: `python prototyp/src/build_strona.py` (po zainstalowaniu zależności, zgodnie z [README](../README.md)). `--list-sources` wypisuje wszystkie użyte źródła Markdown, a `--list-outputs` – wygenerowane HTML. Zmiany lokalne wymagają osobnego zatwierdzenia przed publikacją.
