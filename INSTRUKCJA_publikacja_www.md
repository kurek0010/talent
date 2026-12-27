# Instrukcja publikacji strony Talent

**Stan:** 27.12.2026. Witryna publiczna działa pod [talent-index.pl](https://talent-index.pl/), repozytorium [kurek0010/talent](https://github.com/kurek0010/talent). GitHub Pages korzysta z publicznej gałęzi `main`; plik `CNAME` zawiera `talent-index.pl`. Nie zmieniaj konfiguracji domeny podczas zwykłej aktualizacji treści.

## 1. Zmiana tekstu i podgląd

1. Edytuj odpowiedni plik Markdown według [strona/README.md](strona/README.md), nie wygenerowany HTML.
2. Przebuduj lokalnie: `python prototyp/src/build_strona.py`.
3. Otwórz lokalny `index.html` i odpowiednią podstronę. Wykonaj [testy kalkulatorów i generatora](prototyp/README.md#testy-przed-publikacją).
4. Przejrzyj `git status` i `git diff`. Zmiany przygotuj na osobnej gałęzi, wyłącznie w zaakceptowanych plikach. Nie publikuj prywatnych szkiców, recenzji, plików roboczych, kluczy ani planów przeznaczonych tylko do kontynuacji pracy.

## 2. Publikacja po akceptacji autora

- Sprawdź najnowszy stan zdalnej gałęzi `main` (np. `git fetch origin main`). Gdy na GitHubie pojawiła się nowa kotwica, dołącz ją do wersji wdrożeniowej i ponów build/testy. Nigdy nie nadpisuj opublikowanej historii.
- Publikuj uzgodniony czysty zestaw zmian, bez force-pusha. W razie pojawienia się nowych zmian na zdalnym `main` przerwij i zintegruj je przed powtórzeniem.
- Po pushu zweryfikuj konkretny commit, działanie Actions oraz wdrożenie Pages. Otwórz publiczny adres; sprawdź datę ostatniej publikacji, wartość na pierwszy ekran, odnośniki, wszystkie trzy kalkulatory i aktualny odczyt.
- W przypadku zmiany tylko tekstów workflow `przebudowa_strony.yml` przebudowuje HTML z Markdown. Przy edycji formuły lub reguły obowiązywania postępuj zgodnie z TIP, a przy nowym odczycie używaj [instrukcji aktualizacji](INSTRUKCJA_aktualizacji.md), nie ręcznego nadpisywania danych.

## 3. Utrzymanie domeny i hostingu

Ustawienia Pages w [repozytorium](https://github.com/kurek0010/talent/settings/pages): publikacja z `main` (root), własna domena talent-index.pl, HTTPS. W razie problemu z domeną sprawdź aktualną konfigurację DNS, `CNAME` i stan certyfikatu w ustawieniach GitHub Pages. Weryfikacja domeny w ustawieniach konta GitHub pomaga chronić ją przed przejęciem. Przy zmianach dostawcy domeny korzystaj z bieżącej oficjalnej dokumentacji GitHuba; nie zakładaj stałych adresów, kosztów ani czasów propagacji.

Zwykła redakcja strony nie wymaga zmiany domeny, konfiguracji DNS ani ustawień konta.
