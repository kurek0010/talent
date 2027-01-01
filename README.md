# Talent (TLN) — propozycja standardu rozliczania umów

Talent to propozycja wspólnego standardu rozliczania umów dla osób prywatnych i przedsiębiorstw. W rozwijanej obecnie polskiej wersji opiera się na otwartej regule waloryzacji, która według uzgodnionej wcześniej zasady dzieli między strony wpływ zmian cen i przeciętnych wynagrodzeń. Strony przyjmują tę regułę dobrowolnie. Obecny zakres to polska gospodarka i rozliczenia w PLN.

Jawność reguły, danych i obliczeń umożliwia niezależne sprawdzanie wyniku. Talent jest otwartym projektem badawczym, a kod i dokumentacja pozostają publiczne.

## Reguła obowiązywania od 1 stycznia 2027 r.

Ostatnia wartość ogłoszona przed pierwszym dniem miesiąca obowiązuje przez cały ten miesiąc. Nowa publikacja zmienia kurs najwcześniej od następnego miesiąca. Jeśli publikacja się opóźnia, zachowujemy ostatnią znaną wartość; nie zmieniamy rozliczeń wstecz. Miesiąc obserwacji gospodarki nie jest miesiącem obowiązywania kursu.

Pierwsza zapowiedź na styczeń 2027 to **5,81947 PLN/TLN** (obserwacja z listopada 2026, ogłoszona 25 grudnia). Dotychczasowe kotwice i symulacje do grudnia 2026 zachowują dotychczasową konwencję. Reguła i osobny rejestr publikacji: [TIP-0004](TIP/TIP-0004-staly-kurs-miesieczny.md) oraz [talent_effective.json](prototyp/data/processed/talent_effective.json).

## Dokumentacja

- [Wprowadzenie](strona/artykuly/wprowadzenie.md) i [FAQ](strona/pytania-i-odpowiedzi/faq.md) omawiają zasadę waloryzacji na przykładach pożyczki i płatności odroczonej.
- [Whitepaper](strona/metodologia/whitepaper.md) definiuje indeks jako średnią geometryczną cen i płac. Dowód minimalizacji dotyczy konkretnej dwustronnej miary żalu w modelu jednej płatności.
- [Reguła publikacyjna](strona/metodologia/regula_publikacyjna.md) i [polityka danych](POLITYKA_danych_v0.1.md) opisują miesięczną aktualizację, rejestr kursów i zasady źródłowości. Zmiany metody przechodzą przez [TIP](TIP/).
- [Kalkulator waloryzacji umowy](kalkulator.html) pozwala symulować waloryzację faktury, porównywać archiwalne pożyczki i ewidencjonować rzeczywiste spłaty w wybranych miesiącach. [Przelicznik Talenta](index.html#dane) przelicza kwoty między TLN a PLN według wybranego miesiąca; od 2027 roku wykorzystuje kurs obowiązujący przez cały miesiąc. Przycisk „Dziś” wybiera bieżący okres.

- [Kalkulator rodzinny](kalkulator-rodzinny.html) prowadzi pożyczki wielu osób i pokazuje salda w TLN oraz PLN po dowolnym wpisie. Osobny przykład Oli ma własne, ilustracyjne kursy. Historię swoich pożyczek można zachować w przeglądarce lub pobrać w pliku JSON.

## Edycja strony bez HTML

Wszystkie źródła tekstów witryny opisano w [przewodniku redakcyjnym](strona/README.md). Numerowane [fragmenty strony głównej](strona/glowna/) odpowiadają jej sekcjom. [Jak działa Talent](strona/artykuly/jak-dziala-talent.md) to jeden pełny artykuł; fragment do markera `<!-- czytaj-dalej -->` trafia automatycznie na stronę główną. Opisy zakładek są w [strona/kalkulatory/](strona/kalkulatory/), FAQ w [strona/pytania-i-odpowiedzi/](strona/pytania-i-odpowiedzi/), a dokumenty techniczne w [strona/metodologia/](strona/metodologia/).

Po edycji przebuduj stronę poleceniem opisanym niżej. Nie edytuj wygenerowanych plików HTML; generator może je nadpisać. Linki względne do publicznych podstron są przeliczane automatycznie przez builder.

## Wyniki historyczne

- [Talent wobec kredytów i obligacji – ciężar spłaty](materialy/wyniki_finansowania.md) — modelowe porównania kohort, profili rat, równej wartości bieżącej wpłat i testów użyteczności; [załączniki wynikowe](materialy/badanie-finansowania/README.md).
- [Polska 1989–2024](materialy/wyniki_kruche_gospodarki.md). Maksimum żalu w badanych oknach wynosi 10,4%. Poziomy płac są zgodne z tablicą GUS, a łącznik przy zmianie definicji w 1999 r. pozostaje przybliżeniem. Epizody zagraniczne opisano jako materiał porównawczy.
- [USA](materialy/wyniki_test_stulecia_usa.md). W badanych horyzontach 3, 5, 10, 20 i 30 lat maksimum wynosi 6,1% dla CPI i płac (1939–2025) oraz 19,7% dla CPI i PKB na osobę (1929–2025).
- [Eksperyment PL–US](materialy/wyniki_talent_dwustronny.md) i [karty zagraniczne](materialy/waluty/) dokumentują dalsze tematy badawcze.
- [Porównanie kandydatów](materialy/wyscig_kandydatow.md) i [źródła historycznego testu AUV](materialy/ZRODLA_backtest_historyczny.md) są archiwalne i mają ograniczoną odtwarzalność. AUV (Absolute Unit of Value) był wcześniejszym projektem opartym m.in. na koszyku surowców.

W [walidacji polskich umów](materialy/walidacja_talent_pl.md) porównano cztery reguły dla rat i płatności odroczonej, z analizą płynności oraz kontrolą czterech historycznych publikacji. Dalsza walidacja odczytów na dzień publikacji wymaga archiwum cykli TIP-0003.

## Przebudowa strony i odtwarzanie badań

```bash
cd prototyp
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python src/build_strona.py
```

Builder korzysta z zapisanych danych. Z katalogu głównego repozytorium rejestr kursów obowiązujących weryfikuje `python prototyp/src/talent_effective.py verify`; nie przeliczamy kotwic przy zmianie samej treści. Skrypt dzienny zapisuje demonstrację w `prototyp/data/research/`. Odrębna próba prospektywna jest w testach [TIP-0003](TIP/TIP-0003-tln-pln-prospektywny.md). [Dokumentacja prototypu i polecenia testowe](prototyp/README.md) · [Plan dalszych prac](PLAN_KONTYNUACJI.md) · [Instrukcja publikacji strony](INSTRUKCJA_publikacja_www.md).

## Licencja

Kod i dokumentacja: [MIT](LICENSE) — używaj, kopiuj, modyfikuj bez ograniczeń. Jedna prośba (nie warunek prawny): jeśli zmieniasz formułę, nazwij wynik inaczej niż „Talent (TLN)" albo zaproponuj zmianę przez [TIP](TIP/) — żeby jedna nazwa zawsze oznaczała jedną, weryfikowalną definicję.
