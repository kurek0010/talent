# Reguła publikacyjna TLN-PLN

Stan dokumentacji: 2026-12-27. Polski Talent opiera się na krajowych cenach i przeciętnych wynagrodzeniach. Kotwice opisują miesiące obserwacji, z bazą 100 w styczniu 1996 r. Od stycznia 2027 obowiązuje odrębna, prospektywna reguła rozliczeniowa po zatwierdzeniu publikacji (TIP-0004).

## 1. Kotwice miesięczne w obecnym prototypie

Kotwica to średnia geometryczna dodatnich indeksów cen i płac, znormalizowanych do wspólnej bazy.

$$A(m) = 100 \cdot \sqrt{\frac{I_c(m)}{I_c(m_0)} \cdot \frac{I_w(m)}{I_w(m_0)}}$$

- **Ceny.** Aktualizator dokłada dynamikę CPI GUS z rejestru `first_prints_pln.json` do ostatniego indeksu cen. Jeden brakujący miesiąc może zostać uzupełniony przez przeniesienie poprzedniej dynamiki. Przy drugim kolejnym braku aktualizator przerywa uruchomienie bez dopisania nowych kotwic.
- **Płace.** Punkty rocznych przeciętnych wynagrodzeń przypisane do lipca są interpolowane logarytmicznie. Po końcu interpolacji kod przenosi ostatnią wartość indeksu płac. Roczna wartość może być oznaczona jako przybliżenie. Fundusz płac podzielony przez średnią kroczącą zatrudnienia (TIP-0001) był badany osobno i pozostaje poza aktywną ścieżką.
- **Kalendarz.** Od 25. dnia miesiąca aktualizator oczekuje kotwicy za poprzedni miesiąc. Workflow pobiera aktualnie dostępną tabelę GUS. Planowane odcięcie danych 24. dnia o 12:00 wymaga udokumentowania dat faktycznej dostępności wejść.

## 2. Stała wartość rozliczeniowa na miesiąc (od stycznia 2027)

Należy rozróżnić miesiąc obserwacji, dzień ogłoszenia kotwicy i miesiąc obowiązywania wartości rozliczeniowej. Od stycznia 2027 stosujemy ostatnią kotwicę ogłoszoną **przed pierwszym dniem miesiąca rozliczenia** według czasu polskiego. Przez cały miesiąc wartość jest stała. Jeżeli publikacja się opóźni, poprzedni odczyt nadal obowiązuje. Kolejnego odczytu nie stosujemy wstecz ani w środku rozpoczętego miesiąca.

Kotwicę za listopad 2026 (581,947, czyli **1 TLN = 5,81947 PLN**) opublikowano 25 grudnia 2026 r. Jest to pierwsza zapowiedziana wartość na styczeń 2027. Jeżeli przed 1 stycznia nie zostanie ogłoszony nowszy odczyt, obowiązuje przez cały styczeń. Ogłoszenie kolejnej wartości może zmienić kurs dopiero od początku kolejnego miesiąca.

Źródłem ogłoszenia jest udostępniony, wersjonowany rejestr na publicznym `main`: [`talent_effective.json`](https://github.com/kurek0010/talent/blob/main/prototyp/data/processed/talent_effective.json). Witryna prezentuje ten rejestr i może potrzebować czasu na synchronizację. Rejestr zawiera daty faktycznych cykli publikacji i utrwalone rozpoczęte miesiące; guard blokuje wysłanie nowej publikacji przy zmianie daty i w ostatnich 15 minutach doby. Wartości historyczne i rozpoczęte okresy nie są nadpisywane. Symulacje do grudnia 2026 pozostają dotychczasowymi odczytami retrospektywnymi, a nie odtworzeniem kursów obowiązujących historycznie według tej nowej reguły.

[Pełna reguła i testy TIP-0004](../../TIP/TIP-0004-staly-kurs-miesieczny.md).

## 3. Demonstracja wartości dziennych

Skrypt demonstracyjny oblicza osobne kotwice na potrzeby rekonstrukcji i przedłuża wzrost ostatniej kotwicy według wzoru

$$T(d_k) = A(m) \cdot g^{k/K}, \qquad g = \frac{A(m)}{A(m-1)}, \qquad k=1,\ldots,K.$$

Kod stosuje miesiąc kalendarzowy m+1, podczas gdy wcześniejszy projekt przewidywał okno od 26. dnia m+1 do 25. dnia m+2. Jest to ekstrapolacja. Dla kotwic 100, 110, 110 pierwszy odcinek kończy się na 121, a następny zaczyna na 110, co daje spadek o 9,09%. Ścieżka dzienna wymaga osobnej decyzji o wzorze, kalendarzu i ciągłości. Miesięczny workflow jej nie aktualizuje. Skrypt demonstracyjny zapisuje wyniki w osobnym katalogu badawczym.

## 4. Historia publikacji

Projekt przyjmuje zasadę zachowania opublikowanych wartości. Rejestr `talent_published.json` przechowuje miesiące wykorzystane przez aktualizator przy dopisywaniu kotwic. Odrębny rejestr `talent_effective.json` utrwala udokumentowaną datę ogłoszenia, źródło i rozpoczęte okresy według TIP-0004. Odtworzono cztery kotwice z miesięcy czerwiec–wrzesień 2026 r. oraz przyczynę użycia zastępczych dynamik CPI. Powiązanie odczytów z dokładną migawką wejść, ich datami i skrótem kodu jest testowane w odrębnej serii prospektywnej według TIP-0003. [Rejestr TIP](../../TIP/README.md)

Łańcuch pierwszych odczytów może trwale odbiegać od indeksu obliczonego na danych zrewidowanych. Odtworzenie wyniku wymaga zachowania użytych wersji danych.

## 5. Propozycje do dalszej oceny

W obecnym kodzie przekroczenie 15% bezwzględnej zmiany kotwicy w miesiącu ustawia flagę. Publikacja dekadowa, przełączenie na koszyk walut przy hiperinflacji i alarm rozbieżności źródeł są propozycjami. Częstsze ogłaszanie wartości mogłoby pomóc tylko przy odpowiednio aktualnych wejściach. Polski CPI i HICP częściowo opierają się na wspólnych danych, a rozbieżność dwóch wskaźników nie wskazuje, który zawiera błąd. [Metadane HICP dla Polski, §18.5.2](https://ec.europa.eu/eurostat/cache/metadata/EN/prc_hicp_esmshi4_pl.htm)

Zmiany metody i źródeł przechodzą przez [procedurę TIP](../../TIP/README.md). [Specyfikacja obliczeń](../../specyfikacja.html) · [Polityka danych](https://github.com/kurek0010/talent/blob/main/POLITYKA_danych_v0.1.md)
