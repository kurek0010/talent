# Sprawdź obliczenia Talentu

Publiczny kod i dołączone dane pozwalają sprawdzić historyczne symulacje. Pełne odtworzenie dawnych publikacji TLN-PLN wymaga ustalenia wersji kodu i wejść użytych dla każdej kotwicy. [Specyfikacja obliczeń](specyfikacja.md)

## Instrukcja odtworzenia wyników

Skopiuj i przekaż poniższą instrukcję agentowi albo wykonaj kolejne kroki samodzielnie.

```text
Pracuj w odrębnej kopii repozytorium. Użyj danych zapisanych w prototyp/data/
oraz skryptów z tej samej wersji repozytorium. Odnotuj wersję kodu i wejścia.
Zachowaj opublikowane pliki kotwic i zapisane raporty.

1. Polska: użyj prototyp/src/regret_poland.py. Seria płac 1989–2024
   odpowiada poziomom GUS po denominacji. Łącznik przy zmianie definicji
   w 1999 r. pozostaje przybliżony. Uwzględnij to przy porównaniu wyniku.
2. USA: użyj prototyp/src/regret_century.py. Porównaj CPI i PKB na osobę
   w latach 1929–2025 oraz CPI i płace produkcyjne w latach 1939–2025.
   Skrypt zapisuje CSV z wynikami, dlatego pracuj na odrębnej kopii.
3. Sprawdź horyzonty {3, 5, 10, 20, 30} lat i dostępne lata startu.
   Dla mnożników spłaty R, cen C i płac lub PKB na osobę W policz
   j = max(0, log(R/W), log(C/R)) i raportuj 100 × (exp(j) − 1).
   „Zero” oznacza j < 0,02. Zapisz maksimum, jego okno oraz wersje wejść.
4. Porównaj z wartościami kontrolnymi. W próbie polskiej maksimum
   wynosi 10,4% w latach 1989–1994. W próbie USA wynosi 19,7% w latach
   1929–1932 dla CPI i PKB na osobę oraz 6,1% w latach 1978–2008
   dla CPI i płac. Szerszy zestaw horyzontów jest osobnym testem.
5. Polska–USA: użyj prototyp/src/regret_bilateral.py (2002–2024,
   horyzonty 3, 5, 10, 20 lat). Maksimum TLN-2 wynosi 34,3%
   w oknie 2003–2008. Porównaj wyniki z raportem eksperymentu.
```

W kroku 3 obliczamy miarę odchylenia (żal, ang. *regret*) w skali logarytmicznej:

$$j=\max\left(0,\ln\frac{R}{W},\ln\frac{C}{R}\right),\qquad J=e^j-1.$$

Przemnożenie \\(J\\) przez 100 daje wynik procentowy.

Zgodność rachunku potwierdza odtworzenie wyniku na zapisanych danych wejściowych. Wiarygodność danych i zastosowanie wskaźnika w konkretnej umowie wymagają odrębnej oceny. [Raport polski](../../materialy/wyniki_kruche_gospodarki.md) · [Raport USA](../../materialy/wyniki_test_stulecia_usa.md)
