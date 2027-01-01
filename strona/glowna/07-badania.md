## Biorę pożyczkę

Ile oddam w porównaniu z kredytem bankowym?

W **14 z 15** symulacji siedmioletniej pożyczki na 50 000 zł suma spłat w TLN była niższa niż w modelu bankowym. Dla pożyczki ze stycznia 2019 r. była **o 457 zł wyższa**.

Model bankowy uwzględnia odsetki, a podstawowy wariant TLN ich nie nalicza. Same sumy spłat nie wystarczą do porównania ofert.

[Porównaj raty](../../kalkulator.html#pozyczki-archiwalne) · [Założenia badania](../../materialy/wyniki_finansowania.md#siedem-lat)

<details markdown="1">
<summary>Jak sprawdzić wynik 14 z 15?</summary>

W [danych o pożyczkach (CSV)](../../materialy/badanie-finansowania/dane/konsumpcyjne/results/cohorts.csv) wybierz okres 7 lat (`horizon_years`). Dla każdego stycznia od 2005 do 2019 r. (`start`) porównaj kwoty `sum_pln` dla metod `tln_0` i `bank_fixed_gt5y_cap`. Dla 2019 r. różnica wynosi 66 056,84 zł − 65 599,85 zł = 456,99 zł.
</details>
