# Reguła publikacyjna TLN-PLN

Aktualizacja z 1 stycznia 2027 r. W polskiej wersji Talentu kotwice miesięczne odzwierciedlają zmiany krajowych cen i przeciętnych wynagrodzeń względem bazy 100 w styczniu 1996 r. Od 1 stycznia 2027 r. kurs rozliczeniowy wyznacza data ogłoszenia kotwicy, zgodnie z TIP-0004.

## 1. Kotwice miesięczne {#dane}

Kotwica to średnia geometryczna dodatnich indeksów cen i płac, znormalizowanych do wspólnej bazy. Miesiąc obserwacji oznaczamy przez \\(m\\), a miesiąc bazowy przez \\(m_0\\).

$$A(m)=100\cdot\sqrt{\frac{I_c(m)}{I_c(m_0)}\cdot\frac{I_w(m)}{I_w(m_0)}}.$$

- **Ceny.** Aktualizator mnoży ostatni poziom indeksu cen przez miesięczny mnożnik [CPI GUS](https://stat.gov.pl/obszary-tematyczne/ceny-handel/wskazniki-cen/wskazniki-cen-towarow-i-uslug-konsumpcyjnych-pot-inflacja-/miesieczne-wskazniki-cen-towarow-i-uslug-konsumpcyjnych-od-1982-roku/) z [rejestru danych wejściowych](../../prototyp/data/first_prints_pln.json). Jeden brakujący miesiąc może zostać uzupełniony przez przeniesienie poprzedniej dynamiki. Przy drugim kolejnym braku aktualizator przerywa uruchomienie bez dopisania nowych kotwic.
- **Płace.** Roczne przeciętne wynagrodzenia przypisane do lipca podlegają interpolacji logarytmicznej. Po końcu interpolacji kod przenosi ostatnią wartość indeksu płac. Roczna wartość może być oznaczona jako przybliżenie. Fundusz płac podzielony przez średnią kroczącą zatrudnienia (TIP-0001) był badany osobno i nie jest używany do obliczania opublikowanej serii. Do marca 2025 r. retrospektywny indeks płac wywodzi się z 12-miesięcznej średniej kroczącej logarytmicznie interpolowanych płac. Od kwietnia 2025 r. aktualizator dopisuje nowe kotwice na podstawie interpolacji bez dodatkowego 12-miesięcznego wygładzenia. Zachowujemy dotychczasowe wartości historyczne.
- **Kalendarz.** Od 25. dnia miesiąca aktualizator oczekuje kotwicy za poprzedni miesiąc. Zautomatyzowany cykl publikacji pobiera aktualnie dostępną tabelę GUS. Planowane odcięcie danych 24. dnia o 12:00 wymaga udokumentowania dat faktycznej dostępności wejść.

## 2. Kurs rozliczeniowy obowiązujący przez miesiąc (TIP-0004) {#kurs}

Należy rozróżnić miesiąc obserwacji, dzień ogłoszenia kotwicy i miesiąc obowiązywania wartości rozliczeniowej. Od stycznia 2027 r. stosujemy ostatnią kotwicę ogłoszoną **przed pierwszym dniem miesiąca rozliczenia** według czasu polskiego. Kurs w PLN za 1 TLN otrzymujemy, dzieląc kotwicę przez 100. Przy braku nowego ogłoszenia pozostaje poprzedni kurs. Nie zmieniamy kursu w trakcie rozpoczętego miesiąca ani wstecz. W przypadku kilku kotwic ogłoszonych tego samego dnia stosujemy kotwicę za najnowszy miesiąc obserwacji.

### Jak sprawdzić kurs na styczeń 2027 r.? {#styczen-2027}

1. W [danych wejściowych z 25 grudnia](https://github.com/kurek0010/talent/blob/df654e81ea707bebe6a613218964e56f886b8b7d/prototyp/data/first_prints_pln.json) odszukaj listopad 2026 r. Wskaźnik cen wyniósł 99,8 przy bazie 100 w październiku. Z październikowego indeksu otrzymujemy 371,552 × 0,998 ≈ **370,809**.
2. W [tabeli miesięcznej z tej publikacji](https://github.com/kurek0010/talent/blob/df654e81ea707bebe6a613218964e56f886b8b7d/prototyp/data/processed/talent_anchors.csv) kolumna `I_w` od lipca do listopada ma wartość **913,307**. Do wyznaczenia lipcowego punktu użyto szacunku wynagrodzenia za 2026 r. Punktem wyjścia była [płaca za 2025 r. według GUS](https://eli.gov.pl/eli/MP/2026/192/ogl) i dynamika wynagrodzeń w sektorze przedsiębiorstw z maja 2026 r. W rejestrze szacunek ma oznaczenie `proxy`.
3. Oblicz √(370,809 × 913,307) ≈ **581,947**. Tę wartość znajdziesz w kolumnie `A`. Po podzieleniu jej przez 100 otrzymasz **5,81947 zł za 1 TLN**.
4. [Ogłoszenie z 25 grudnia 2026 r.](https://github.com/kurek0010/talent/commit/df654e81ea707bebe6a613218964e56f886b8b7d) było ostatnim przed 1 stycznia 2027 r. Stąd ten sam kurs przez cały styczeń. W rejestrze publikacji pole `anchor` zawiera tysięczne części punktu indeksu, więc zapisano tam 581947.

[Sprawdź kod aktualizatora](../../prototyp/src/talent_update.py) · [Wróć do przelicznika](../../index.html#dane)

Źródłem ogłoszenia jest udostępniony, wersjonowany rejestr na publicznym `main`: [`talent_effective.json`](https://github.com/kurek0010/talent/blob/main/prototyp/data/processed/talent_effective.json). Przelicznik i kalkulator na witrynie korzystają z tego rejestru. Aktualizacja witryny może wymagać czasu na synchronizację. Rejestr zawiera daty faktycznych cykli publikacji i utrwalone rozpoczęte miesiące; kontrola przed publikacją blokuje wysłanie nowego ogłoszenia przy zmianie daty i w ostatnich 15 minutach doby. Wartości historyczne i rozpoczęte okresy nie są nadpisywane. Symulacje do grudnia 2026 r. pozostają dotychczasowymi odczytami retrospektywnymi, a nie odtworzeniem kursów obowiązujących historycznie według tej nowej reguły.

[Pełna reguła i testy TIP-0004](../../TIP/TIP-0004-staly-kurs-miesieczny.md).

## 3. Wartości dzienne – odrębna demonstracja

Skrypt demonstracyjny oblicza osobne kotwice na potrzeby rekonstrukcji i przedłuża wzrost ostatniej kotwicy według wzoru

$$g_m=\frac{A(m)}{A(m-1)},\qquad T(d_k)=A(m)\cdot g_m^{k/K},\quad k=1,\ldots,K.$$

W demonstracji \\(K\\) jest liczbą dni miesiąca kalendarzowego \\(m+1\\), a \\(d_k\\) jego \\(k\\)-tym dniem. Wcześniejszy projekt przewidywał okno od 26. dnia miesiąca \\(m+1\\) do 25. dnia miesiąca \\(m+2\\). Jest to ekstrapolacja. Dla kotwic 100, 110, 110 pierwszy odcinek kończy się na 121, a następny zaczyna na 110, co daje spadek o 9,09%. Ścieżka dzienna wymaga osobnej decyzji o wzorze, kalendarzu i ciągłości. Zautomatyzowany miesięczny cykl publikacji jej nie aktualizuje. Skrypt demonstracyjny zapisuje wyniki w osobnym katalogu badawczym.

## 4. Historia publikacji

Projekt przyjmuje zasadę zachowania opublikowanych wartości. Rejestr `talent_published.json` przechowuje miesiące wykorzystane przez aktualizator przy dopisywaniu kotwic. Odrębny rejestr `talent_effective.json` utrwala udokumentowaną datę ogłoszenia, źródło i rozpoczęte okresy według TIP-0004. Odtworzono cztery kotwice za czerwiec–wrzesień 2026 r. oraz przyczynę użycia zastępczych dynamik CPI. Powiązanie odczytów z dokładną migawką wejść, ich datami i skrótem kodu jest testowane w odrębnej serii prospektywnej według TIP-0003. [Rejestr TIP](../../TIP/README.md)

Łańcuch pierwszych odczytów może trwale odbiegać od indeksu obliczonego na danych zrewidowanych. Odtworzenie wyniku wymaga zachowania użytych wersji danych.

## 5. Propozycje do dalszej oceny

W obecnym kodzie zmiana kotwicy o więcej niż 15% w dowolnym kierunku powoduje oznaczenie odczytu flagą `tryb_awaryjny`. Publikacja dekadowa, przełączenie na koszyk walut przy hiperinflacji i alarm rozbieżności źródeł są propozycjami. Częstsze ogłaszanie wartości mogłoby pomóc tylko przy odpowiednio aktualnych wejściach. Polski CPI i HICP częściowo opierają się na wspólnych danych, a rozbieżność dwóch wskaźników nie wskazuje, który zawiera błąd. [Metadane HICP dla Polski, §18.5.2](https://ec.europa.eu/eurostat/cache/metadata/EN/prc_hicp_esmshi4_pl.htm)

Zmiany metody i źródeł przechodzą przez [procedurę TIP](../../TIP/README.md). [Specyfikacja obliczeń](../../specyfikacja.html) · [Polityka danych](https://github.com/kurek0010/talent/blob/main/POLITYKA_danych_v0.1.md)
