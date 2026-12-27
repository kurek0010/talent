# Talent w kruchych gospodarkach — test Polski i epizody zagraniczne

**Data raportu:** 2026-07-04 · **Korekta 2026-11-15.** Doprecyzowano zakres testu i miarę strat. Usunięto wniosek o 70% straty dla wierzyciela w Argentynie, którego nie uzasadniało porównanie dwóch ścieżek CPI. Tabela wyników Polski zachowuje opublikowane liczby.

## Polska 1989–2024 — wynik warunkowy

Kod: `prototyp/src/regret_poland.py`. CPI pochodzi z FRED/OECD (POLCPIALLMINMEI), a roczne płace pochodzą z tablic wpisanych do skryptu. Weryfikacja 2026-11-15 potwierdziła zgodność 36 poziomów z tablicą GUS po uwzględnieniu denominacji. Przy przejściu z szeregu netto na brutto w 1999 r. skrypt stosuje przybliżoną dynamikę 11,1%. Ta dynamika wciąż wymaga niezależnego potwierdzenia.

Test obejmuje wszystkie dostępne lata startu dla horyzontów 3, 5, 10, 20 i 30 lat. Mnożniki spłaty, cen i wynagrodzeń oznaczono odpowiednio przez \\(R\\), \\(C\\) i \\(W\\). Miara odchylenia („żal”, ang. *regret*) wynosi:

$$J=\max\left(0,\frac{R}{W}-1,\frac{C}{R}-1\right).$$

Skrypt oblicza równoważną miarę logarytmiczną \\(j\\) i raportuje \\(100(e^j-1)\\). Wynik poniżej progu \\(j<0{,}02\\) odpowiada wartości poniżej około 2,02% w skali tabeli. Łącznie badano 112 okien. W tabeli mediana przy parzystej liczbie okien jest górną środkową obserwacją, a p95 to statystyka pozycyjna (bez interpolacji). Test dotyczy jednej płatności i uproszczonego indeksu, bez odwzorowania opóźnień publikacji i braków danych.

| Sposób rozliczenia | Odsetek okien poniżej progu | Mediana | p95 | Najgorszy przypadek |
|---|---|---|---|---|
| **Talent** | **98%** | **0,0%** | **0,0%** | **10,4%** (wierzyciel, 1989→1994) |
| CPI | 98% | 0,0% | 0,0% | 21,9% (dłużnik, 1989→1994) |
| Indeks wynagrodzeń | 98% | 0,0% | 0,0% | 21,9% (wierzyciel, 1989→1994) |
| Kwota nominalna | 4% | 32,6% | 1 589% | **10 813%** (wierzyciel, 1989→2019) |

Maksimum Talentu wyniosło 10,4% w latach 1989–1994, przy przyjętym szeregu wynagrodzeń. Przy symetrii ilorazów obie strony mają w modelu ten sam żal. Etykieta strony w tabeli odzwierciedla wybór w kodzie przy równych teoretycznie odchyleniach. Wartość 10 813% dla spłaty nominalnej oznacza miarę odchylenia \\(C/R-1\\), której odpowiada odzyskanie poniżej 1% początkowej siły nabywczej.

## Niemcy i Argentyna — materiał porównawczy

Liczby dotyczące tych epizodów są przybliżeniami wymagającymi weryfikacji źródłowej. Poniższe rachunki są ilustracjami warunkowymi, a nie odtworzeniem historycznych rozliczeń.

- **Niemcy 1923.** Przy wzroście cen o 20% w jeden dzień jednodniowe opóźnienie pełnej waloryzacji oznaczałoby spadek siły nabywczej o około 16,7%. To ilustracja kosztu opóźnienia.
- **Argentyna 2002.** Dla wzrostu cen o 41% i płac o 7% model daje wzrost obciążenia względem płac o ok. 14,8% i ubytek siły nabywczej o ok. 12,9%.
- **Argentyna 2007–2015.** Przy identycznej ścieżce płac porównanie mnożników CPI ×2,2 i ×7 daje indeks niższy o około 44% względem wariantu z wyższym CPI. Do oszacowania zmiany siły nabywczej konkretnej spłaty potrzebne są również płace i odpowiedni wskaźnik cen.
- **Kredyty UVA.** Porównanie indeksacji cenowej i mieszanej w epizodzie wzrostu cen i płac może zilustrować zmianę obciążenia ratą. Wpływ na niewypłacalność i działania państwa wymaga osobnych danych i modelu.

## Dalsze prace

Do zbadania pozostają m.in. zasady kwalifikowania alternatywnych źródeł i umowne postępowanie w warunkach kryzysu. Niniejsze badanie historyczne nie odwzorowuje reguły TIP-0004, zgodnie z którą od stycznia 2027 r. kurs rozliczeniowy za dany miesiąc jest ustalany z kotwic faktycznie ogłoszonych przed jego rozpoczęciem. Nie przeliczamy wyników historycznych wstecz. [Aktualna reguła publikacyjna](../strona/metodologia/regula_publikacyjna.md).
