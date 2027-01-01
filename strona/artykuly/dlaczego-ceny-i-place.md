# Dlaczego tylko ceny i wynagrodzenia?

Czy do pożyczki na mieszkanie warto dodać cenę złota, kurs euro albo indeks giełdowy? Odpowiedź zależy od tego, co chcemy zachować przez lata.

**Ceny** pomagają oszacować, ile kupi osoba, która odzyska pieniądze. **Płace** pomagają oszacować, jak dużą część przeciętnego wynagrodzenia pochłonie spłata. Oba pytania pojawiają się przy zwykłej pożyczce w złotych. Stąd wybór tych dwóch danych.

## Kiedy inna miara może być lepsza?

Jeśli wykonawca zobowiązał się dostarczyć miedziane przewody, znaczenie ma cena miedzi. Jeśli ktoś odkłada na czesne w euro, liczy się kurs euro. Indeks cen akcji pomaga śledzić wartość wybranego portfela. W każdej z tych sytuacji można wskazać konkretny wydatek lub składnik majątku.

Dla Oli i jej mamy wzrost ceny złota mógłby podnieść spłatę nawet wtedy, gdyby ceny ich zakupów i płace stały w miejscu. Każdy dodatkowy składnik wymaga więc odpowiedzi na pytanie, jaki wspólny problem rozwiązuje. Z tego samego powodu sam Talent może być słabą miarą kosztu konkretnego mieszkania.

## Co pokazało porównanie z metalami, walutami i akcjami? {#pilot}

Wzięliśmy 51 par lat z polskimi danymi. Dla każdej pary porównaliśmy, o ile zmalała siła nabywcza spłaty i o ile wzrósł jej udział w dochodzie. Zapisaliśmy większą z tych dwóch niekorzystnych zmian, a gdy żadna nie wystąpiła, wpisaliśmy zero. Następnie dla każdej reguły wybraliśmy najgorszy wynik. **Im mniej, tym lepiej według tego kryterium.**

W wersji opartej na cenach i płacach największe pogorszenie wyniosło **1,13%**. Dla samych cen było to **2,18%**, dla samych płac **2,57%**. Sprawdziliśmy też 8 dodatkowych wskaźników z 3 różnymi wagami. W żadnym z tych 24 wariantów dodatkowy składnik nie obniżył najgorszego wyniku w pełnej próbie.

| Dodatek do cen i płac | Waga 5% | Waga 10% | Waga 20% |
|---|---:|---:|---:|
| Złoto | 1,22% | 1,31% | 3,88% |
| Miedź | 1,72% | 2,93% | 5,30% |
| Srebro | 1,67% | 3,14% | 9,03% |
| Aluminium | 1,72% | 2,93% | 6,19% |
| Koszyk czterech metali | 1,48% | 2,46% | 4,40% |
| Dolar amerykański | 1,26% | 2,02% | 3,52% |
| Euro | 1,70% | 2,89% | 5,23% |
| Ceny akcji w USA | 1,71% | 2,68% | 6,61% |

Przy wadze złota 10% ceny i płace mają po 45%. Wszystkie dodatkowe wskaźniki wyrażamy w złotych. Liczby w tabeli opisują pogorszenie sytuacji jednej ze stron, a nie stopy zwrotu z metali, walut czy akcji.

## Co zmienia wniosek?

Najwięcej zależy od jednej pary lat. W latach 2021–2022 w modelu Talentu siła nabywcza zwrotu spadła o 1,04%, a relacja spłaty do dochodu wzrosła o 1,13%. Spłata pochłaniająca wcześniej 10% dochodu zajęłaby około 10,11%.

**Po pominięciu tej jednej pary lepiej wypadają same ceny.** Ich najgorszy wynik to 0,22%, a Talentu 0,75%. Także jeśli zamiast najgorszego przypadku policzyć średnią dla wszystkich 51 par, same ceny osiągają około 0,05% wobec 0,06% dla Talentu. Z kolei w samych latach 2011–2020 warianty z domieszką 10% miedzi i 10% euro wypadły według maksimum lepiej od Talentu.

To mały pilotaż. Badane okresy zachodzą na siebie. Wynik uzasadnia pozostawienie prostej reguły do dalszych prób. Przy innym celu, w innym kraju albo w dłuższym kryzysie przewagę może mieć inna miara.

## Dlaczego oba składniki ważą tyle samo? {#wagi}

Równe traktowanie cen i płac jest założeniem. Jeśli zamiana obu zmian miejscami ma dawać tę samą kwotę, identyczne zmiany mają być w pełni zachowane, a dwa kolejne okresy mają się składać w jeden, otrzymujemy [średnią geometryczną](../metodologia/whitepaper.md#srednia).

Dla jednej płatności, przy przyjętej w projekcie [mierze odchyleń od cen i płac](../metodologia/whitepaper.md#odchylenia), ta średnia daje najmniejsze możliwe większe odchylenie. Gdy ceny wyprzedzają płace, jest jedynym takim rozwiązaniem. Gdy płace wyprzedzają ceny, ten sam minimalny wynik dają też pozostałe mnożniki między wzrostem cen a wzrostem płac. W przykładzie ze strony głównej tę własność ma każda kwota od 10 400 do 10 500 zł.

Dowód dotyczy sposobu łączenia dwóch wybranych wskaźników. Osobną kwestią pozostaje, czy dobrze reprezentują potrzeby konkretnych ludzi. [Badanie innych wag, rat i faktur](../../materialy/walidacja_wag_talenta.md) pokazuje, jak wynik zależy od harmonogramu i celu porównania.

## Jak odtworzyć pilotaż? {#dane}

Porównujemy jedną płatność, bez odsetek, opłat i podatków, zakładając pełną spłatę. Używamy rocznych średnich. Miesięczne rozliczenia według [reguły publikacyjnej](../metodologia/regula_publikacyjna.md#kurs) mają osobny kalendarz.

W każdym okresie dzielimy poziom końcowy przez początkowy. Oznaczmy mnożnik cen przez C, płac brutto przez W, dodatkowego wskaźnika przez X, a dochodu rozporządzalnego na osobę przez H. Ten ostatni pochodzi z innej statystyki niż płace, choć jest z nimi powiązany. Wprowadzamy go wyłącznie do oceny obciążenia spłatą. Dla udziału dodatku a mnożnik spłaty R wynosi

$$R=(\sqrt{CW})^{1-a}X^a.$$

Wynik dla jednej pary lat liczymy w procentach jako

$$100\times\max(0,1-R/C,R/H-1).$$

Pierwszy ułamek odnosi spłatę do koszyka, drugi do dochodu. W tej próbie mierzymy bezpośrednio procentową utratę siły nabywczej. Formalny dowód w projekcie korzysta z odwrotnego ilorazu C/R i z płac zamiast dochodu.

Porównujemy wszystkie pary lat osobno w blokach 2011–2020 (45 par) i 2021–2024 (6 par). Zachowujemy przerwę ze względu na zmianę podstawy uogólniania danych GUS. Dodatkowe wyniki obejmują porównania rok do roku oraz pomocniczą próbę z płacami zamiast dochodu.

[Pobierz dane roczne (CSV)](../../materialy/pilot-skladnikow/dane.csv) i [skrypt obliczeniowy](../../materialy/pilot-skladnikow/analiza.py) do jednego katalogu. Uruchom w nim `python3 analiza.py` i porównaj [pełny wydruk](../../materialy/pilot-skladnikow/wyniki.txt). Pliki wystarczają do powtórzenia rachunku bez dostępu do sieci.

- [Ceny i płace w badaniu polskim](../../prototyp/src/regret_poland.py), [tabela wynagrodzeń GUS](https://stat.gov.pl/obszary-tematyczne/rynek-pracy/pracujacy-zatrudnieni-wynagrodzenia-koszty-pracy/przecietne-miesieczne-wynagrodzenie-w-gospodarce-narodowej-w-latach-1950-2025,2,1.html) oraz [dochody w walidacji wag](../../prototyp/src/walidacja_wag.py). Źródłem dochodów jest wykres 1 w [raporcie GUS za 2024 r.](https://stat.gov.pl/files/gfx/portalinformacyjny/pl/defaultaktualnosci/5486/9/23/1/budzety_gospodarstw_domowych_2024.pdf).
- [Dane Banku Światowego](https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx), arkusz „Monthly Prices”, ceny metali w USD z wydania z 2 grudnia 2026 r. Koszyk jest średnią geometryczną czterech cen po przeliczeniu na złote.
- [Ceny akcji w USA bez dywidend](https://fred.stlouisfed.org/series/SPASTT01USM661N), [kurs dolara za euro](https://fred.stlouisfed.org/series/DEXUSEU) i [kursy NBP](https://nbp.pl/statystyka-i-sprawozdawczosc/kursy/archiwum-kursow-srednich-tabela-a/). Miesięczne średnie w dolarach mnożymy przez średni kurs dolara w złotych w tym samym miesiącu, a potem uśredniamy 12 miesięcy. Kurs euro w złotych jest w tym ujęciu przybliżony.
