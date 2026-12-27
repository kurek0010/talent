# Załączniki do badania finansowania

Kanoniczny opis: [Talent wobec kredytów i obligacji – ciężar spłaty](../wyniki_finansowania.md). Ten katalog zawiera wyłącznie wybrane końcowe wyniki modelowych symulacji i wykresy. Nie zawiera danych indywidualnych kredytobiorców ani surowych migawek źródłowych. Oficjalne źródła, założenia i ograniczenia wskazano w artykule. Szczegółowe archiwum obliczeń z kodem i zapisanymi wejściami jest zachowane oddzielnie.

## Dane wynikowe CSV

- `dane/konsumpcyjne/results/cohorts.csv`, `distribution.csv` — kohorty 6, 7 i 8 lat, podsumowania i rozkłady wariantów. Główny wykres dotyczy 7 lat.
- `dane/hipoteczne/wyniki/kohorty.csv`, `rozklady_pelne_kohorty.csv` — pełne i otwarte harmonogramy, przyjęte metryki oraz rozkłady. Główny wykres wykorzystuje tylko zakończone 20-letnie annuitety.
- `dane/hipoteczne/wyniki/kohorty_60x_placa.csv`, `rozklady_60x_placa.csv` — kontrola ze znormalizowanym kapitałem równym 60 przeciętnym miesięcznym płacom z roku startu, bez wcześniejszej definicji płac.
- `dane/hipoteczne/wyniki/porownanie_miesiecznych_rat.csv` — zestawienie różnic poszczególnych modeli względem kwartalnego modelu bankowego.
- `dane/obligacje/wyniki_edo_10l.csv`, `wyniki_coi_4l.csv`, `wyniki_edo_20l.csv` — modele wykupu i porównania, z odróżnieniem wartości brutto i netto.
- `dane/obligacje/przeplywy_roczne.csv`, `rolowanie_audyt.csv`, `porownanie_deflatorow.csv` — przepływy, sprawdzenie rolowania i kontrola różnych konwencji CPI.

## Uzupełniające badania użyteczności

- `dane/uzytecznosc-rat/profil_roczny.csv`, `porownanie_parowane_kohorty.csv` i `hipoteczny-profil-raty-dane.csv` — mediany roczne, porównania parami oraz dokładne wartości dwupanelowego wykresu.
- `dane/kontrola-npv/kohorty_npv.csv`, `mediany_npv.csv` i `dane/uzytecznosc-wycena/rowna_wycena_kohorty.csv` — kontrola równej wartości bieżącej, dopasowanej ex post, dla 0%, 2%, 4% i 6% realnego dyskonta. To nie wycena oferty dostępnej na początku umowy.
- `dane/test1-plynnosc/agregaty.csv`, `pary_bank_tln.csv` — zagregowane deficyty modelowych budżetów gospodarstw, przy jawnych założeniach.
- `dane/test2-dim/kohorty.csv`, `punkty_kontrolne.csv` — wynikowe porównania mechanizmów DIM oraz wybranych momentów sald i rat, nie konkretne kontrakty.
- `dane/test3-placowy/epizody.csv`, `statystyki.csv` — zestawienia eksperymentalnych wariantów nogi płacowej, niewdrażanych do TLN-PLN.
- `dane/test4-uniwersalnosc/podsumowanie_par_TLN.csv`, `podsumowanie_par_wszystkie_miary.csv` — zagregowane porównania różnych harmonogramów i indeksów.
- `dane/uzytecznosc-oszczednosci/podsumowanie_okien.csv` — liczebność okien i realne zmiany TLN; opis historycznej próby, nie gwarancja wartości.

## Wykresy

`wykresy/konsumpcyjny-7l.svg` i `wykresy/edo-10l.svg` są statycznymi wykresami pełnych rocznych kohort, w nominalnych tysiącach PLN. Główne porównanie EDO pokazuje wartości przed opodatkowaniem; wariant netto pozostaje w danych. `wykresy/hipoteczny-profil-raty.svg` pokazuje 20 lat udziału raty w średniej płacy brutto (osiem roczników 1999–2006, kapitał 60× średniej płacy startowej), z kontrolą równej PV przy 2% realnego dyskonta. Dodatkowy `wykresy/hipoteczny-20l.svg` zachowuje pierwotne porównanie sum nominalnych spłat. Wszystkie wykresy można otworzyć na stronie w pełnej rozdzielczości.
