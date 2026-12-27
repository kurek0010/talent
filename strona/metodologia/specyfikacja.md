# Specyfikacja obliczeń TLN-PLN

Stan dokumentacji: 27 grudnia 2026 r. Wartość miesięcznej kotwicy wynika z indeksów cen i płac, a kurs rozliczeniowy zależy od daty jej ogłoszenia. Poniżej opisano oba mechanizmy oraz niezależną demonstrację wartości dziennych. [Reguła publikacyjna](regula_publikacyjna.md) · [Polityka danych](https://github.com/kurek0010/talent/blob/main/POLITYKA_danych_v0.1.md)

## 1. Kotwica miesięczna

Niech \\(m\\) oznacza miesiąc obserwacji, a \\(I_c(m)\\) i \\(I_w(m)\\) odpowiednio indeks cen i indeks płac. Oba indeksy są wyrażone we wspólnej bazie (styczeń 1996 = 100). Kotwica jest ich średnią geometryczną:

$$A(m)=\sqrt{I_c(m)\cdot I_w(m)}.$$

Do marca 2025 r. retrospektywny indeks płac wywodzi się z 12-miesięcznej średniej kroczącej logarytmicznie interpolowanych płac. Od kwietnia 2025 r. aktualizator dopisuje nowe kotwice na podstawie interpolacji bez dodatkowego 12-miesięcznego wygładzenia. Zachowujemy dotychczasowe wartości historyczne.

Aktualizator `talent_update.py` wykonuje następujące operacje.

**Ostatnia publikacja.** Ustala ostatni opublikowany miesiąc na podstawie rejestru `talent_published.json` i pobiera jego poziomy indeksów z pliku CSV kotwic. Od 25. dnia miesiąca oczekuje kotwicy za poprzedni miesiąc.

**Ceny.** Aktualizuje indeks cen na podstawie miesięcznej dynamiki CPI GUS zapisanej w `first_prints_pln.json`. Jeśli \\(D_c(m)\\) to wartość CPI w skali, w której poprzedni miesiąc = 100, obowiązuje wzór:

$$I_c(m)=I_c(m-1)\cdot\frac{D_c(m)}{100}.$$

Przy jednym brakującym miesiącu skrypt może przenieść ostatnią znaną dynamikę CPI. Przy dwóch kolejnych brakach przerywa aktualizację.

**Płace.** Oblicza indeks płac przez logarytmiczną interpolację rocznych przeciętnych wynagrodzeń przypisanych do lipca. Jeżeli \\(P_y\\) i \\(P_{y+1}\\) oznaczają te wynagrodzenia, a \\(k\\) liczbę miesięcy od lipca roku \\(y\\), interpolowana płaca wynosi:

$$P(m)=\exp\left[\left(1-\frac{k}{12}\right)\ln P_y+\frac{k}{12}\ln P_{y+1}\right],\qquad k=0,\ldots,12.$$

Indeks płac jest skalowany względem poziomu indeksu z lipca 2024 r. (miesiąc \\(m_b\\)):

$$I_w(m)=I_w(m_b)\cdot\frac{P(m)}{P(m_b)}.$$

Po końcu interpolacji aktualizator przenosi ostatnią wartość indeksu płac.

**Kontrola.** Zapisuje flagę `tryb_awaryjny`, jeżeli bezwzględna względna zmiana kotwicy przekroczy 15%:

$$\left|\frac{A(m)}{A(m-1)}-1\right|>0{,}15.$$

W nowych wierszach aktualizator zaokrągla poziomy indeksów i kotwice do trzech miejsc po przecinku, a miesięczny mnożnik kotwicy do pięciu miejsc po przecinku. Starsze wiersze zachowują pierwotną precyzję. Flaga jest wyznaczana przed zaokrągleniem. Pełne archiwum danych wejściowych i mechanizm postępowania w trybie awaryjnym pozostają do rozstrzygnięcia.

Kontrola zapisanych danych: kotwica za grudzień 2025 r. w pliku CSV opublikowanej serii wynosi **568,215**. Starszy wynik demonstracji, **552,7**, pochodził z odrębnej ścieżki obliczeń. Korekta dokumentacji z 15 listopada 2026 r. rozróżnia pochodzenie tych wartości.

## 2. Kurs rozliczeniowy obowiązujący przez miesiąc (TIP-0004)

Miesiąc rozliczenia \\(X\\) nie jest miesiącem obserwacji kotwicy. Od stycznia 2027 r. kurs na cały miesiąc wyznacza najnowsza udokumentowana publikacja sprzed jego rozpoczęcia, według czasu polskiego. Dla każdej publikacji \\(i\\) oznaczmy datę ogłoszenia przez \\(p_i\\), miesiąc obserwacji przez \\(m_i\\), a pierwszy dzień miesiąca rozliczenia przez \\(d_X\\). Wybieramy publikację \\(i_X\\) o najpóźniejszej dacie; przy tej samej dacie decyduje najnowszy miesiąc obserwacji (maksimum leksykograficzne):

$$(p_{i_X},m_{i_X})=\max\{(p_i,m_i):p_i<d_X\}.$$

Kotwicę przypisaną do miesiąca rozliczenia oznaczmy przez \\(B(X)\\), a kurs w PLN za 1 TLN przez \\(K(X)\\):

$$B(X)=A(m_{i_X}),\qquad K(X)=\frac{B(X)}{100}.$$

Przy braku nowego ogłoszenia obowiązuje ostatni znany kurs. Ogłoszenie w trakcie miesiąca nie zmienia jego kursu.

Rejestr `talent_effective.json` przechowuje kotwice i indeks CPI przeskalowane do tysięcznych części punktu indeksu (pola `anchor` i `price`), rzeczywistą datę ogłoszenia (`publishedOn`), miesiąc obserwacji (`observationMonth`) oraz ślad publikacji (`evidence`). Pole `values` zawiera utrwalone kursy rozpoczętych miesięcy. Brakujący wpis dla rozpoczętego miesiąca jest jednoznacznie wyznaczany z publikacji sprzed jego początku. Zapowiedź kolejnego miesiąca nie zostaje utrwalona przed jego rozpoczęciem.

Pierwsza zapowiedź na styczeń 2027 r. wynikała z publikacji `anchor=581947`, `observationMonth=2026-11`, `publishedOn=2026-12-25`:

$$K(\text{2027-01})=\frac{581{,}947}{100}=5{,}81947\quad\text{PLN/TLN}.$$

Jest to kurs stycznia, o ile do jego początku nie pojawi się nowsze ogłoszenie. Symulacje do grudnia 2026 r. pozostają retrospektywne. [TIP-0004 i testy](../../TIP/TIP-0004-staly-kurs-miesieczny.md).

## 3. Wartości dzienne – odrębna demonstracja

Skrypt `talent_daily.py` oblicza osobne kotwice z CPI w `monthly.parquet` i rocznych płac z `regret_poland.py`. Wygładza indeks płac średnią kroczącą z 12 miesięcy. W miesiącu kalendarzowym \\(m+1\\) ekstrapoluje dynamikę ostatniej kotwicy:

$$g_m=\frac{A(m)}{A(m-1)},\qquad T(d_k)=A(m)\cdot g_m^{k/K},\quad k=1,\ldots,K.$$

We wzorze \\(K\\) jest liczbą dni miesiąca \\(m+1\\), a \\(d_k\\) jego \\(k\\)-tym dniem. Wszystkie wielkości we wzorze pochodzą z serii demonstracyjnej. Na granicy miesięcy może wystąpić skok. Ewentualna publikacja wartości dziennych wymaga odrębnej decyzji w ramach TIP. Skrypt zapisuje wyniki w `prototyp/data/research/`.

## 4. Warianty badawcze płac i cen

TIP-0001 opisuje fundusz płac dzielony przez średnią kroczącą zatrudnienia, zbadany na danych USA. Mediana wynagrodzeń z badania GUS, rozważana w TIP-0002, jest dostępna za miesiące od stycznia 2024 r. Odczyty mają opóźnienie (np. dane za marzec 2026 r. ukazały się 2 września). Aktualizator nie korzysta z tych wariantów. HICP Polski i CPI częściowo opierają się na wspólnych danych źródłowych.

[Rejestr TIP](../../TIP/README.md) · [Zapowiedź GUS](https://stat.gov.pl/dla-mediow/informacje-prasowe/informacja-o-badaniu-rozklad-wynagrodzen-w-gospodarce-narodowej%2C2%2C1.html?contrast=default) · [Kalendarium GUS](https://stat.gov.pl/kalendarium/02-09-2026.html) · [Metadane HICP, §18.5.2](https://ec.europa.eu/eurostat/cache/metadata/EN/prc_hicp_esmshi4_pl.htm)

## 5. Metryka w testach historycznych

Niech \\(R\\) oznacza mnożnik spłaty, \\(C\\) mnożnik cen, a \\(W\\) mnożnik płac lub dochodu. W badanym oknie definiujemy miarę odchylenia (żal, ang. *regret*) jako największe dodatnie odchylenie od punktu odniesienia:

$$J=\max\left(0,\frac{R}{W}-1,\frac{C}{R}-1\right).$$

Skrypty testowe stosują zapis logarytmiczny i przeliczenie na skalę procentową:

$$j=\max\left(0,\ln\frac{R}{W},\ln\frac{C}{R}\right),\qquad 100J=100(e^j-1).$$

Próg tabelaryczny „zero” oznacza \\(j<0{,}02\\), co odpowiada granicy:

$$J<e^{0{,}02}-1\approx0{,}0202.$$

Granica odpowiada w przybliżeniu 2,02%.

Przy ustalonych dodatnich \\(C\\) i \\(W\\), gdy \\(C>W\\), największy żal minimalizuje jednoznacznie \\(R=\sqrt{CW}\\). Gdy \\(C\le W\\), każdy mnożnik od \\(C\\) do \\(W\\) daje żal równy zero. [Dowód i przykład](whitepaper.md).

| Próba | Punkty odniesienia | Maksymalny żal Talentu |
| --- | --- | --- |
| Polska 1989–2024 | CPI i poziomy płac GUS z przybliżonym łącznikiem 1999 r. | 10,4% (1989–1994) |
| USA 1939–2025 | CPI i płaca godzinowa pracowników produkcyjnych w przemyśle | 6,1% (1978–2008) |
| USA 1929–2025 | CPI i nominalny PKB na osobę | 19,7% (1929–1932) |

W każdej próbie badano horyzonty 3, 5, 10, 20 i 30 lat. [Odtwarzanie testów z pomocą agenta](dla_agenta.md).
