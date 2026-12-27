# TIP-0004 — Stały kurs rozliczeniowy w miesiącu kalendarzowym

**Data:** 2026-12-27. **Status:** zaakceptowany przez autora; lokalne wdrożenie i testy, publikacja po odbiorze. Data rozpoczęcia reguły: **1 stycznia 2027 r.**

## Problem

Kotwica opisuje konkretny miesiąc obserwacji, lecz może zostać obliczona i ogłoszona dopiero później. Odczyt za listopad 2026 r. ogłoszono 25 grudnia. Nie jest on tym samym co wartość, którą można było znać w listopadzie. Przy rzeczywistym rozliczeniu strony powinny wiedzieć z góry, jaki kurs obowiązuje przez cały miesiąc, niezależnie od dnia otrzymania kolejnych danych.

## Reguła

1. Nie zmieniamy sposobu obliczania kotwic cenowo-płacowych, ich bazy ani historii. Dane miesięcznych obserwacji pozostają w `talent_anchors.csv` i `talent_anchors.json`.
2. Od I 2027 kurs rozliczeniowy w miesiącu X to najnowsza kotwica **rzeczywiście ogłoszona przed pierwszym dniem miesiąca X** w strefie Europe/Warsaw. Kurs ten pozostaje niezmienny do końca miesiąca. Jeśli nie ma nowego ogłoszenia, obowiązuje ostatnia znana kotwica. Zaległe odczyty ogłoszone w tym samym dniu uporządkowujemy według miesiąca obserwacji; najnowszy jest miarodajny.
3. Ogłoszenie w trakcie miesiąca (nawet 1. dnia) zmienia dopiero zapowiedź na następny miesiąc, nigdy rozpoczęty okres. Zapowiedź może się zmienić, jeśli przed początkiem kolejnego miesiąca pojawi się nowsze ogłoszenie.
4. Historia do XII 2026 pozostaje retrospektywną serią badawczą bez nowej reguły i bez wymyślonych dat dostępności. Dotychczasowe symulacje nie są przeliczane. Nie wolno przedstawiać ich jako rzeczywistych kursów obowiązujących wówczas według TIP-0004.

## Data ogłoszenia i audyt

Źródłem publikacji jest skutecznie udostępniony zapis w publicznej gałęzi `main` repozytorium Talent. GitHub Pages jest prezentacją tego źródła i może wymagać czasu na synchronizację. Data kotwicy to nie data uruchomienia crona, nie termin planowany ani data podmiany HTML.

Odrębny publiczny rejestr `prototyp/data/processed/talent_effective.json` zawiera `firstMonth=2027-01`, zweryfikowane `publications` (miesiąc obserwacji, data ogłoszenia w czasie polskim, ceny i TLN w tysięcznych punktu, ślad konkretnego publicznego commita/cyklu) oraz `values` (zaakceptowane już rozpoczęte okresy obowiązywania). Rejestr jest wyłącznie dopisywany; nie wolno podmieniać rekordów lub antydatować publikacji. Zapowiedzi kolejnego miesiąca nie zapisujemy jako `values` przed jego rozpoczęciem.

Skrypt `talent_effective.py register` działa po skutecznej aktualizacji kotwic, porównuje istniejącą historię z `HEAD`, rejestruje nowe kotwice faktyczną datą cyklu w czasie warszawskim i utrwala brakujące rozpoczęte miesiące. Jeśli pośredni odczyt był wcześniej ogłoszony bez rejestru, proces zatrzymuje się zamiast zgadywać datę. `verify-for-publish` przed commitem i bezpośrednio przed pushem sprawdza append-only i datę; nowego ogłoszenia nie rozpoczyna w ostatnich 15 minutach doby. Wysyłanie do GitHuba ma ograniczony czas. Nieudana lub niejednoznaczna publikacja wymaga sprawdzenia publicznego `main` przed ponowieniem. Daty rejestru wynikają z udokumentowanego cyklu publikacji, nie z późniejszego ręcznego uzupełniania.

Brak udanego nowego cyklu nie zawiesza reguły: już znana publikacja pozwala deterministycznie ustalić rozpoczęty miesiąc nawet bez nowego pliku strony. Builder materializuje te wartości na podstawie rejestru, a interfejs rozróżnia rozpoczęte miesiące od zapowiedzi i danych retrospektywnych. W razie opóźnienia synchronizacji strony należy korzystać z najnowszej wersji publicznego rejestru. Nie jest to jeszcze pełne archiwum wszystkich migawek wejściowych i wersji algorytmu; to osobny cel TIP-0003.

## Przykład potwierdzony historią Git

| Miesiąc obserwacji | Rzeczywista data ogłoszenia | Kotwica | PLN za TLN | Ślad publikacji |
|---|---|---:|---:|---|
| 2026-09 | 2026-10-25 | 583,698 | 5,83698 | [f11da70](https://github.com/kurek0010/talent/commit/f11da704cb8ffa8215e92e2f60ef1292728dd24f) |
| 2026-10 | 2026-12-11 | 582,530 | 5,82530 | [01a924f](https://github.com/kurek0010/talent/commit/01a924fae6758de7b531c6d21b0fffef16ebb3cf) |
| 2026-11 | 2026-12-25 | 581,947 | 5,81947 | [df654e8](https://github.com/kurek0010/talent/commit/df654e81ea707bebe6a613218964e56f886b8b7d) |

Powyższe daty i wartości potwierdzono w publikowanych plikach z konkretnych commitów. **Wyłącznie ilustracyjnie**: gdyby reguła obowiązywała już w grudniu, wartość 5,83698 (ogłoszona 25 października) pozostałaby stała przez cały grudzień mimo dwóch ogłoszeń w grudniu. Reguła zaczyna się jednak dopiero w I 2027. Pierwszą zapowiedzianą wartością na styczeń jest 5,81947 PLN/TLN, wynikającą z ogłoszenia 25 grudnia; jeśli nie nastąpi nowsza publikacja przed 1 stycznia, ta wartość obowiązuje przez cały styczeń.

## Test i granice zmiany

`python -m unittest discover -s prototyp/tests -p test_talent_effective.py` sprawdza: styczeń 2027, brak oficjalnego okresu grudnia 2026, publikację w trakcie miesiąca, publikację pierwszego dnia i opóźnienie kilku kotwic, przejście roku w polskiej strefie czasu i odrzucenie zmian historii, antydatowania i zamrażania przyszłych miesięcy. Testy korzystają z kopii rejestru w pamięci, nie zapisują surowych danych.

TIP-0004 nie zmienia matematycznej definicji, interpolacji wynagrodzeń, polityki CPI, wskaźników z badań, historycznych symulacji ani oddzielnego programu prospektywnego TIP-0003. Nie stanowi oceny prawnej umów.
