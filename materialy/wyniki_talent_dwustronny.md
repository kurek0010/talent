# Talent w umowie międzynarodowej — wyniki Polska–USA (2002–2024)

**Data:** 2026-07-04 · **Kod:** `prototyp/src/regret_bilateral.py`

**Korekta 2026-11-15.** Zawężono zakres wniosku do porównanych wariantów i poprawiono długość okna z maksimum. Tabela zachowuje opublikowane liczby.

**Status:** retrospektywny eksperyment Polska–USA, nie wdrożony kurs rozliczeniowy. Aktywna reguła TLN-PLN opiera się na danych polskich i obowiązuje miesięcznie od stycznia 2027 r. (TIP-0004); nie obejmuje eksperymentu TLN-2 ani nie zmienia jego historycznych wyników. [Aktualna reguła publikacyjna](../strona/metodologia/regula_publikacyjna.md).

## Konstrukcja

Talent dwustronny (TLN-2) dla umowy polsko-amerykańskiej jest średnią geometryczną dwóch hipotetycznych krajowych indeksów TLN po sprowadzeniu ich do tej samej waluty. Każdy indeks jest znormalizowany do 1 w roku bazowym 2002. Zmianę kursu walutowego dzieli się po połowie w skali logarytmicznej:

$$V_{\mathrm{PLN}}(t)=\sqrt{\mathrm{TLN}_{\mathrm{PL}}(t)\,\mathrm{TLN}_{\mathrm{US}}(t)\,\frac{S(t)}{S(0)}}.$$

$$V_{\mathrm{USD}}(t)=\frac{V_{\mathrm{PLN}}(t)}{S(t)/S(0)}.$$

\\(S(t)\\) oznacza liczbę PLN za 1 USD w roku \\(t\\), a \\(S(0)\\) kurs roku bazowego. Oba wyniki są bezwymiarowymi mnożnikami zmiany wartości w swojej walucie.

Miara odchylenia („żal”, ang. *regret*) uwzględnia jednocześnie cztery punkty odniesienia: CPI i wynagrodzenia w Polsce, wyrażone w PLN, oraz CPI i wynagrodzenia w USA, wyrażone w USD. Wynik okna stanowi największe dodatnie odchylenie od któregokolwiek punktu odniesienia, zgodnie z kierunkiem porównania dla wierzyciela i dłużnika. Każda strona może pełnić obie role. Badano wszystkie dostępne lata startu dla horyzontów 3, 5, 10 i 20 lat. Wynik poniżej progu 0,02 w skali logarytmicznej odpowiada wartości poniżej około 2,02% w skali raportu. Kolumna p95 oznacza 95. percentyl. Łącznie badano 54 okna.

## Wyniki

Wariant 50/50 PLN+USD nominal dzieli zmianę kursu geometrycznie (mnożnik w PLN \\(\sqrt{S(t)/S(0)}\\)), a nie jako arytmetyczny koszyk dwóch walut.

| Jednostka umowy | Odsetek okien poniżej progu | Mediana | p95 | Najgorszy przypadek |
|---|---|---|---|---|
| **TLN-2 dwustronny** | 20% | 5,7% | **23,0%** | **34,3%** (dłużnik US, 2003→2008) |
| TLN-US | 43% | 3,4% | 33,6% | 60,7% (wierzyciel PL, 2003→2008) |
| TLN-PL | 13% | 13,4% | 48,9% | 77,2% (dłużnik US, 2003→2008) |
| USD nominal | 0% | 19,1% | 77,0% | 84,6% |
| 50/50 PLN+USD nominal (geometrycznie) | 0% | 23,4% | 70,1% | 85,0% |
| PLN nominal | 0% | 30,6% | 77,9% | **93,0%** |

Kontekst próby: mnożnik wynagrodzeń w Polsce wyniósł 3,84, a w USA 1,82; mnożnik CPI odpowiednio 2,01 i 1,74. Kurs zmienił się nieznacznie (mnożnik 0,98). Relacja mnożników płac realnych w Polsce i w USA wynosiła około 1,83 (w przybliżeniu dwukrotność). W próbie widoczna była znaczna konwergencja wynagrodzeń.

## Interpretacja

W tej próbie TLN-2 ma najniższe maksimum spośród wymienionych wariantów, 34,3%, w oknie 2003–2008 (pięć lat). Porównanie wariantów nie ustanawia własności minimaksowej względem czterech ograniczeń. Kontrola dla tego pojedynczego okna dała minimum ex post około 27,95%, wobec około 34,34% dla TLN-2. Minimum jednego okna nie rozstrzyga, jak zaprojektować jedną regułę dla wszystkich okien.

Porównanie innych par gospodarek oraz wersje wielostronne pozostają tematami dalszych badań.

## Zastrzeżenia

Dane roczne: wynagrodzenia w Polsce pochodzą z tablic GUS/ZUS (zakres weryfikacji i ograniczenia opisuje [raport dla Polski](wyniki_kruche_gospodarki.md)); wynagrodzenia w USA dotyczą pracowników produkcyjnych w przemyśle; kurs jest średnią roczną NBP. CPI dla Polski pochodzi z FRED/OECD, a CPI i płace dla USA z FRED. Wyniki są wrażliwe na dobór próby 2002–2024, obejmującej okres znacznej konwergencji. Wskazane są testy innych par gospodarek w dłuższym horyzoncie (np. USA–Wielka Brytania od 1939 r.), z uwzględnieniem rzeczywistych dat publikacji danych.
