# Talent polski — plan kontynuacji

**Stan wersji:** 27 grudnia 2026 r. Właściciel projektu zatwierdził kierunek rozwoju. Nową witrynę i TIP-0004 opublikowano oraz zweryfikowano na talent-index.pl. Niniejsze wydanie obejmuje artykuł o finansowaniu po niezależnej recenzji i rozszerzone zastosowania, zaakceptowane przez autora.

## 1. Co zostało wykonane

- [x] Uporządkowano wszystkie treści witryny w edytowalnych plikach Markdown. Mapę źródeł zawiera [strona/README.md](strona/README.md).
- [x] Strona główna: krótsze wprowadzenie, wykres, wstęp felietonu „Jak działa Talent” z linkiem „Czytaj dalej”, przelicznik, odnośniki do trzech kalkulatorów i FAQ. Status projektu badawczego tylko na początku; archiwalne AUV usunięto z sekcji głównej, zachowując dokumentację.
- [x] Kalkulatory: faktura, pożyczki archiwalne (dowolny okres i liczba rat, benchmark stałego oprocentowania i IRR), pożyczka z faktycznymi wpłatami, saldem i podglądem spłaty. Miesiąc i rok, „Dziś”, bez wyboru dnia.
- [x] [TIP-0004](TIP/TIP-0004-staly-kurs-miesieczny.md): od stycznia 2027 stała wartość przez cały miesiąc według ostatniej publikacji sprzed jego rozpoczęcia. Pierwsza zapowiedź na styczeń to 5,81947 zł/TLN (ogłoszona 25 XII). Brak nowej publikacji oznacza zachowanie poprzedniej wartości; nie zmieniamy historii. Symulacje do XII 2026 zachowane.
- [x] 54 testy zakończone pomyślnie (40 Node, 6 buildera, 8 rejestru), w tym przeglądarka, granica roku, opóźnione ogłoszenie i poprzednie wyniki. [Polecenia testowe](prototyp/README.md).

- [x] Uproszczono sekcję „Zastosowania” na stronie głównej do jednego zdania i odnośników; przeniesiono tam przykład pożyczki. Usunięto ramkę informacyjną o przejściu na TIP-0004; mechanizm kursu, dane i przelicznik pozostają bez zmian.

- [x] Ujednolicono język i pojęcia dziewięciu artykułów działów „Wyniki badań” i „Metodologia i dane”; wzory LaTeX generator przetwarza na natywne MathML bez zależności przeglądarkowej od CDN. Usunięto odnośnik do archiwalnego porównania AUV z whitepaper, pozostawiając archiwum. Bez zmian wzoru Talentu, wag, danych lub wyników historycznych.

- [x] Domyślny motyw witryny: sepia na stronie głównej, w kalkulatorach i artykułach. Wyraźny wybór motywu przez użytkownika jest zapamiętywany.

- [x] Po niezależnym audycie merytorycznym doprecyzowano konwencję obserwacji i kursu, różnicę między historycznym i bieżącym składnikiem płacowym, konstrukcję szczytu raty przy wyrównanym PV, porównanie obciążenia i salda, założenia płynności oraz geometryczny wariant PL–US. Potwierdzono liczby, wagi i kotwice; bez zmian formuły lub danych.

## 2. Kolejny krok: bezpieczne wdrożenie i weryfikacja operacyjna

- [x] 27.12.2026 — po akceptacji autora opublikowano tylko pliki publiczne, bez prywatnych recenzji i roboczego planu. Wdrożenie GitHub Pages dla [4bd254f](https://github.com/kurek0010/talent/commit/4bd254f1120d4e665b01e361dc857ff48e133d6a) zakończone pomyślnie, domena talent-index.pl zwróciła nową stronę i kalkulator. Wszystkie historyczne kotwice zachowane. [Instrukcja publikacji](INSTRUKCJA_publikacja_www.md).
- [ ] Sprawdzić 1 stycznia 2027, czy przelicznik i kalkulator z przyciskiem „Dziś” wykorzystują styczniowy kurs obowiązujący i nie czekają na dane styczniowe.
- [ ] Po kolejnym rzeczywistym cyklu (planowo 25 stycznia) potwierdzić, że `talent_effective.json` zawiera nową udokumentowaną publikację, styczeń jest utrwalony, a publikacja wyznacza kurs lutowy, nie zmieniając stycznia. Zweryfikować datę i dane, nie polegać wyłącznie na zielonym statusie Actions. [Instrukcja aktualizacji](INSTRUKCJA_aktualizacji.md).
- [ ] Po pierwszym rozpoczętym kolejnym miesiącu skontrolować przekazanie zapowiedzi do obowiązującego kursu oraz zachowanie ostatniej wartości w razie opóźnienia.
- [ ] W lutym sprawdzić rzeczywisty roczny odczyt GUS wynagrodzeń oraz obsługę zachowanego szacunku. Nie korygować dotychczas opublikowanych kotwic.

## 3. Następna faza badań

Priorytet autora: weryfikacja różnych scenariuszy spłat, szczególnie gdy Talent przewyższa benchmark obligacji lub komercyjnej pożyczki. Nie zmieniamy formuły tylko dlatego, że wynik bywa wyższy lub niższy od innej metody.

- [x] [Porównanie kredytów i obligacji](materialy/wyniki_finansowania.md): kohorty kredytów konsumpcyjnych 6–8 lat, hipotek 20/30 lat, EDO/COI i rolowanie; historyczne dane rynkowe, profil obciążeń, kontrola równego zrealizowanego PV przy 0/2/4/6% realnego dyskonta, pilotaże płynności IPiSS/GUS, DIM, spójność harmonogramów i test polski alternatywnej nogi płacowej. Ograniczenia i przeciwprzykłady uwzględniono po niezależnej recenzji. [Załączniki wynikowe](materialy/badanie-finansowania/README.md). Aktywna formuła i wagi 50/50 bez zmian; badanie wag odłożone.
- [ ] Poszerzyć test o wycenę ex ante, porównywalny koszt ryzyka i kapitału, indeksację płacową i rosnący harmonogram nominalny oraz inne gospodarki, szczególnie okresy stagnacji lub spadku płac realnych. Uzupełnić dane o rzeczywiste budżety gospodarstw i ceny zabezpieczeń hipotecznych.
- [ ] Sprawdzić przykład rzeczywistej zanonimizowanej faktury odroczonej i pożyczki (gdy dostępne) lub jawny scenariusz modelowy. Zbadać udział raty w budżecie kupującego oraz płynność sprzedawcy; nie ograniczać się do projektowej miary żalu. Przygotować testy rozumienia reguły przez osoby spoza projektu.
- [ ] Uzupełnić źródłowo dane historyczne i łącznik zmiany definicji płac z 1999 r.; przeprowadzić analizę wrażliwości i niezależną replikację. [Audyt kotwic 2026](materialy/audyt_kotwic_2026.md) · [Walidacja polskich umów](materialy/walidacja_talent_pl.md) · [Badanie wag](materialy/walidacja_wag_talenta.md).
- [ ] Dokończyć oddzielny pilotaż [TIP-0003](TIP/TIP-0003-tln-pln-prospektywny.md) z dokładnymi migawkami wejść, momentem dostępności, wersją kodu i skrótem archiwum. Uzupełnić wcześniej planowaną listopadową próbę wyłącznie na podstawie udokumentowanych danych i czasu dostępności, przeprowadzić dwa kolejne przyszłe cykle na osobnej serii, próbę braku odczytu i niezależne odtworzenie. Odnotować wyniki bez zmian publicznych kotwic. Ocenić także TIP-0001/TIP-0002.
- [ ] Wzorcowy zapis warunków rozliczenia prywatnej pożyczki i płatności odroczonej: wersja reguły, kurs obowiązujący, reguła braku nowej publikacji, odsetki, opłaty, wcześniejsza spłata i nadzwyczajne okoliczności. Poddać odrębnej analizie prawnej i podatkowej.
- [x] Rozszerzono [katalog zastosowań](strona/artykuly/wprowadzenie.md): pożyczki i płatności odroczone, rodzinne rozliczenia majątkowe, wspólne finansowanie i fundusze oraz wieloletnie zobowiązania.
- [ ] Osobno zbadać model bilansowy wzajemnej pomocy i kasy zapomogowo-pożyczkowej (płynność, rezerwy, wyjście członka, dopuszczalność prawna).
- [ ] Dopiero potem zbadać TLN-2 (gospodarki i kursy walutowe, ryzyko, koszty i porównania w kryzysach) oraz konstrukcje wielostronne. AUV pozostaje materiałem historycznym.

## 4. Jak wznawiać pracę

Teksty edytować zgodnie z [mapą](strona/README.md), nie w wygenerowanych HTML. Przed zmianami przeczytać [AGENTS.md](AGENTS.md) i [regułę publikacyjną](strona/metodologia/regula_publikacyjna.md). Po każdym obszarze zapisać rezultat, pliki, testy, datę i kolejny krok; przerwane zadania wznawiać od ostatniego potwierdzonego punktu. Nie zmieniać historii ani formuły bez TIP; publikacja wymaga zgody autora.
