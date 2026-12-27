# Specyfikacja obliczeń TLN-PLN

Stan dokumentacji: 2026-12-27. Aktualizator kotwic i pokazowa ścieżka dzienna mają osobne wejścia. Odrębna reguła kursu rozliczeniowego rozpoczyna się w I 2027. [Reguła publikacyjna](regula_publikacyjna.md) · [Polityka danych](https://github.com/kurek0010/talent/blob/main/POLITYKA_danych_v0.1.md)

## Kotwica miesięczna

Indeksy cen i płac są wyrażone we wspólnej bazie (styczeń 1996 = 100). W takim zapisie wzór przyjmuje postać:

```text
A(m) = √(I_c(m) × I_w(m))
```

1. `talent_update.py` czyta ostatni miesiąc z rejestru publikacji i pobiera odpowiadające mu poziomy z CSV kotwic. Od 25. dnia miesiąca oczekuje kotwicy za poprzedni miesiąc.
2. Indeks cen `I_c` jest mnożony przez dynamikę CPI m/m z `first_prints_pln.json` podzieloną przez 100. Przy jednym brakującym miesiącu skrypt może przenieść ostatnią dynamikę. Przy dwóch kolejnych brakach przerywa aktualizację.
3. Indeks płac `I_w` jest obliczany przez interpolację logarytmów rocznych przeciętnych wynagrodzeń między punktami lipcowymi i skalowanie do indeksu z lipca 2024 r. Po końcu interpolacji aktualizator przenosi ostatnią wartość.
4. Flaga `tryb_awaryjny` oznacza zmianę kotwicy o więcej niż 15% w dowolną stronę. Pełne archiwum wejść i wdrożenie trybu awaryjnego pozostają do rozstrzygnięcia.

Kontrola zapisanych danych: kotwica za grudzień 2025 r. w obecnym CSV to **568,215**. Starszy wynik demonstracji **552,7** należał do innej ścieżki. Korekta opisu z 2026-11-15 rozróżnia pochodzenie tych wartości.

## Kurs obowiązujący przez miesiąc (TIP-0004)

Miesiąc rozliczenia X nie oznacza miesiąca obserwacji kotwicy. Dla X ≥ 2027-01 odczyt obowiązujący w X to najnowsza udokumentowana publikacja sprzed początku X (w polskiej strefie czasowej):

```text
B(X) = ostatnia A(m) spośród publikacji o dacie p < X-01
kurs PLN/TLN w X = B(X) / 100
```

Rejestr `talent_effective.json` przechowuje kotwice i indeks CPI w tysięcznych częściach punktu (`anchor`, `price`), rzeczywistą datę ogłoszenia (`publishedOn`), miesiąc obserwacji (`observationMonth`) i ślad publikacji (`evidence`). `values` zachowuje wartości utrwalone dla rozpoczętych miesięcy, a brakujący rozpoczęty miesiąc wynika deterministycznie z publikacji sprzed jego początku. Zapowiedź następnego miesiąca nie jest zamrażana przed jego rozpoczęciem.

Pierwsza zapowiedź na I 2027: `anchor=581947`, `observationMonth=2026-11`, `publishedOn=2026-12-25`, czyli 5,81947 PLN/TLN. Ogłoszenie w X nie zmienia wartości w X. Starsze symulacje pozostają retrospektywne. [TIP-0004 i testy](../../TIP/TIP-0004-staly-kurs-miesieczny.md).

## Ścieżka dzienna — demonstracja

`talent_daily.py` liczy osobne kotwice z CPI w `monthly.parquet` i rocznych płac z `regret_poland.py`. Wygładza indeks płac średnią kroczącą z 12 miesięcy, a w miesiącu kalendarzowym m+1 przedłuża ostatnią dynamikę:

```text
g = A(m) / A(m−1)
T(d_k) = A(m) × g^(k/K)     k = 1…K (dni miesiąca m+1)
```

Na granicy miesięcy może wystąpić skok. Osobna decyzja przez TIP ma określić wzór i kalendarz przyszłej publikacji. Skrypt zapisuje wyniki w `prototyp/data/research/`.

## Warianty badawcze płac i cen

TIP-0001 opisuje fundusz płac dzielony przez średnią kroczącą zatrudnienia, zbadany na danych USA. Mediana poziomów wynagrodzeń z badania GUS, rozważana w TIP-0002, jest dostępna za miesiące od stycznia 2024 r. Pierwsze odczyty są opóźnione, np. dane za marzec 2026 r. ukazały się 2 września. Aktualizator nie korzysta z tych wariantów. HICP Polski i CPI mają wspólne dane źródłowe. [Rejestr TIP](../../TIP/README.md) · [Zapowiedź GUS](https://stat.gov.pl/dla-mediow/informacje-prasowe/informacja-o-badaniu-rozklad-wynagrodzen-w-gospodarce-narodowej%2C2%2C1.html?contrast=default) · [Kalendarium GUS](https://stat.gov.pl/kalendarium/02-09-2026.html) · [Metadane HICP, §18.5.2](https://ec.europa.eu/eurostat/cache/metadata/EN/prc_hicp_esmshi4_pl.htm)

## Sprawdzenie metryki w testach historycznych

```text
R = mnożnik spłaty, C = mnożnik cen, W = mnożnik płac lub dochodu
żal okna = max(0, R/W − 1, C/R − 1)
j = max(0, log(R/W), log(C/R))
próg tabelaryczny „zero” = j < 0,02, czyli 100 × (exp(j) − 1) < ok. 2,02%
```

Przy stałych C i W oraz C > W minimum największego żalu daje R = √(C×W). Dla C ≤ W całe pasmo od C do W daje żal równy zero. [Dowód i przykład](whitepaper.md)

| Próba | Punkty odniesienia | Maksymalny żal Talenta |
| --- | --- | --- |
| Polska 1989–2024 | CPI i poziomy płac GUS z przybliżonym łącznikiem 1999 r. | 10,4% (1989–1994) |
| USA 1939–2025 | CPI i płaca pracowników produkcyjnych w przemyśle | 6,1% (1978–2008) |
| USA 1929–2025 | CPI i PKB na osobę | 19,7% (1929–1932) |

Dla każdej próby powyżej badano horyzonty 3, 5, 10, 20 i 30 lat. [Odtwarzanie testów z pomocą agenta](dla_agenta.md)
