# Najczęstsze pytania o Talent

## Czym jest Talent i dla kogo powstaje?

Talent to propozycja wspólnego, dobrowolnie przyjmowanego standardu rozliczania umów dla osób prywatnych i przedsiębiorstw. W Polsce opiera się na krajowych cenach i przeciętnych wynagrodzeniach, a płatność odbywa się w PLN. Przykładowe zastosowania to pożyczka i płatność odroczona. [Jak działa Talent](../artykuly/jak-dziala-talent.md) · [Wprowadzenie](../artykuly/wprowadzenie.md)

## Czy Talent jest walutą, kryptowalutą albo środkiem płatniczym?

Nie. To jednostka rozliczeniowa. W polskim wariancie kwotę wyrażoną w TLN przelicza się na złote i płaci w PLN.

## Czy można oszczędzać w Talentach?

Kiedy pożyczasz komuś własne pieniądze, Twoją należność można zapisać w TLN. Indeks określa sposób obliczenia zwrotu. Sam zapis nie jest lokatą i nie gwarantuje spłaty ani zachowania siły nabywczej. [Porównaj historyczne wyniki z obligacjami i wzrostem cen](../artykuly/pozyczanie-i-oszczedzanie.md#porownanie).

## Jak spłacać kilka osób w rodzinie?

W [kalkulatorze rodzinnym](../kalkulatory/rodzina.md) wpisz każdą pożyczkę osobno. Jeśli warunki pożyczek na to pozwalają, możesz dzielić wpłaty w różny sposób. Spłata dla jednej osoby pomniejsza tylko jej należność. [Zobacz przykład zakupu mieszkania](../artykuly/mieszkanie-z-pomoca-rodziny.md).

## Dlaczego uwzględniamy ceny i płace, a pomijamy złoto albo kursy walut?

Ceny opisują siłę nabywczą zwrotu, a płace pomagają ocenić ciężar spłaty. [Porównanie z dodatkowymi składnikami](../artykuly/dlaczego-ceny-i-place.md#pilot) pokazuje wyniki i ograniczenia próby z metalami, walutami i indeksem cen akcji.

## Od czego zależy kwota spłaty?

Mnożnik waloryzacji jest średnią geometryczną zmian cen i przeciętnych płac. Gdy płace rosną szybciej od cen, kwota indeksowana rośnie szybciej, niż wynikałoby z CPI. Gdy ceny rosną szybciej od płac, spłata według TLN jest niższa od spłaty według CPI. Połowa realnej zmiany płac oznacza tu połowę zmiany **logarytmicznej**. Wzór wyznacza samą waloryzację kwoty. [Wzór i dowód](../metodologia/whitepaper.md)

## Dlaczego ceny i wynagrodzenia mają jednakowy udział w obliczeniach?

Równe wagi są świadomą propozycją podziału skutków rozjazdu cen i płac. Średnia geometryczna leży w połowie między ich zmianami w skali logarytmicznej. Nie oznacza to identycznych strat procentowych ani uniwersalnie optymalnej miary sprawiedliwości.

Jeżeli ceny rosną szybciej od płac, środek geometryczny wyrównuje dwa projektowo zdefiniowane odchylenia: obciążenie spłaty względem płac i utratę siły nabywczej względem cen. Jeżeli płace rosną szybciej od cen, również inne mnożniki w przedziale od zmian cen do zmian płac minimalizują tę metrykę. Wybór środka jest zasadą wzajemności. [Metoda obliczeń i jej uzasadnienie](../metodologia/whitepaper.md)

## Czy któraś ze stron może ponieść stratę?

Tak. Gdy ceny rosną szybciej niż płace, rośnie obciążenie w stosunku do przeciętnego wynagrodzenia, a siła nabywcza spłaty w odniesieniu do CPI spada. Symetria dotyczy ilorazów przyjętych w modelu. Talent nie mierzy koszyka zakupów ani dochodu konkretnej osoby i nie chroni indywidualnie przed utratą pracy czy niewypłacalnością. Sytuacja konkretnego dłużnika lub wierzyciela zależy także od jego dochodów, kosztów i płynności.

## Czy Talent jest niezależny od państwa i banków centralnych?

Żadna ze stron nie wyznacza kursu na potrzeby własnej umowy. Wynik można odtworzyć z opublikowanych danych i wzoru. Na ceny i wynagrodzenia wpływają jednak również decyzje instytucji państwowych i banków centralnych. Ważne są też źródła danych, moment publikacji i wersja metody. [Reguła publikacyjna](../metodologia/regula_publikacyjna.md)

## Czy pożyczka w Talentach jest nieoprocentowana?

Pożyczka w TLN może być udzielona bez odsetek. Kwota w PLN nadal zależy od zmian wartości jednostki. Przy wzroście płac realnych może powstać zwrot powyżej inflacji, przy ich spadku poniżej inflacji. Odsetki i opłaty, jeśli występują, są odrębnymi elementami warunków umowy.

## Kiedy ogłoszona wartość Talentu zaczyna obowiązywać?

Od stycznia 2027 r. wartość ogłoszona w danym miesiącu obowiązuje przez cały kolejny miesiąc. Pierwsza wartość to 5,81947 zł za 1 TLN, obowiązująca przez cały styczeń 2027 r. i wynikająca z odczytu za listopad 2026 r., ogłoszonego 25 grudnia. Jeżeli przed początkiem miesiąca nie ogłoszono kolejnej wartości, nadal obowiązuje ostatnio ogłoszona. Późniejsze ogłoszenie nie zmienia rozliczeń dotyczących wcześniejszych miesięcy.

Miesiąc obserwacji danych, data ogłoszenia odczytu i miesiąc obowiązywania wartości to trzy różne informacje. Do grudnia 2026 r. włącznie zachowujemy dotychczasowe symulacje oparte na odczytach przypisanych do miesięcy obserwacji. Są one retrospektywne: nie dowodzą, że ich odczyty były wówczas znane lub obowiązywały w wybranych miesiącach. [Reguła publikacyjna](../metodologia/regula_publikacyjna.md)

## Czy odczyty za wszystkie miesiące są dostępne od razu i oparte na kompletnych danych?

Nie zawsze. Statystyki mają opóźnienia publikacyjne. Podstawą polskiego składnika płacowego są roczne przeciętne wynagrodzenia interpolowane do miesięcy oraz reguły przenoszenia ostatniej wartości. Roczna wartość może być przybliżeniem; alternatywna metoda z TIP-0001 jest oddzielnym eksperymentem. [Reguła publikacyjna](../metodologia/regula_publikacyjna.md)

## Jak projekt radzi sobie z brakami danych i silną inflacją?

Aktualizator korzysta z jednego źródła CPI. Przy jednym brakującym miesiącu może przenieść ostatnią znaną dynamikę, a przy drugim kolejnym braku przerywa aktualizację. Bezwzględna zmiana kotwicy powyżej 15% w miesiącu jest sygnalizowana flagą, która nie potwierdza kompletności danych. Porównania alternatywnych źródeł, publikacja dekadowa i koszyk awaryjny pozostają propozycjami. CPI i HICP Polski korzystają częściowo z tych samych danych, więc ich porównanie ma ograniczoną wartość przy wykrywaniu błędów źródłowych. [Reguła publikacyjna](../metodologia/regula_publikacyjna.md)

## Czy każdy może zweryfikować wartość Talentu?

Publiczny kod i dane pozwalają sprawdzić, jak wynik zależy od wejść. Pełne odtworzenie konkretnej publikacji wymaga także dokładnej migawki użytych danych, wersji kodu i informacji o chwili publikacji. Archiwum wiążące te elementy z każdym odczytem pozostaje do ukończenia. [Przykład ze stycznia 2027 r.](../metodologia/regula_publikacyjna.md#styczen-2027) · [Weryfikacja obliczeń](../../dla_agenta.html)

## Jakie wyniki dały testy historyczne?

W polskiej próbie z lat 1989–2024 maksimum projektowej miary żalu wyniosło 10,4% dla horyzontów 3, 5, 10, 20 i 30 lat, przy założeniach historycznego szeregu płac. Roczne poziomy zweryfikowano w GUS, a porównywalność przy zmianie definicji w 1999 r. wymaga dalszej weryfikacji. W próbie USA z tymi samymi horyzontami uzyskano 6,1% dla CPI i płac z lat 1939–2025 oraz 19,7% dla CPI i PKB na osobę z lat 1929–2025. Wyniki dotyczą symulacji opartych na danych historycznych i miarze przyjętej w projekcie. Nie dowodzą, że Talent zmniejsza niewypłacalność ani zawsze poprawia sytuację obu stron. [Raport polski](../../materialy/wyniki_kruche_gospodarki.md) · [Raport USA](../../materialy/wyniki_test_stulecia_usa.md)

## Co warto zapisać w umowie?

Przykładowa konstrukcja wiąże zmianę kwoty w PLN z ilorazem dwóch odczytów TLN-PLN. Wymaga wskazania serii, wersji reguły, miesięcy właściwych dla terminów, postępowania w razie braku publikacji, wcześniejszej spłaty oraz odsetek lub opłat. Wzorzec klauzuli i jego weryfikacja prawna oraz podatkowa są osobnymi pracami. [Podstawa prawna i ograniczenia](../artykuly/wprowadzenie.md#ograniczenia)

## Czy Talent można stosować między gospodarkami i walutami?

Talent dwustronny TLN-2 jest kierunkiem badań. Połączenie lokalnych indeksów wymaga uwzględnienia kursu walutowego, znormalizowania indeksów, uzgodnienia źródeł i kalendarza odczytów. Symetryczna średnia może dzielić ryzyko, ale nie jest automatycznie uniwersalną miarą dla każdej umowy międzynarodowej. [Eksperyment PL–US](../../materialy/wyniki_talent_dwustronny.md)
