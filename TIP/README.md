# TIP – propozycje zmian metody

Każda zmiana formuły, źródeł danych lub reguły publikacyjnej Talentu wymaga przygotowania TIP (*Talent Improvement Proposal*), czyli ponumerowanego dokumentu z uzasadnieniem, testem na danych i decyzją. Wzorcem dla tej procedury są BIP (Bitcoin Improvement Proposals) i EIP (Ethereum Improvement Proposals).

## Procedura

1. **Opis problemu.** TIP powstaje jako publiczny szkic z opisem problemu i mechanizmu.
2. **Propozycja zmiany.** Projekt opisuje konkretną zmianę definicji lub kodu, w miarę możliwości bez nowych zależności.
3. **Test na danych.** Wyniki i kod testu dołączamy do TIP przed zmianą obowiązującej metody.
4. **Decyzja i wdrożenie.** Po akceptacji definicja wchodzi do reguły publikacyjnej z uzasadnieniem i odnośnikiem do TIP. Zmiana obowiązuje prospektywnie; opublikowanych wartości indeksu nie przeliczamy.

## Statusy

`Szkic` → `Testowany` → `Zaakceptowany` / `Odrzucony` → `Wdrożony`

Uzgodnienie dotyczy poprawności zastosowania kryteriów i testów, nie oczekiwanej wartości indeksu.

## Szablon

Nagłówek (numer, tytuł, autor, data, status) · Problem · Proponowana zmiana · Test na danych (kod i wyniki) · Skutki uboczne i elementy zachowane bez zmian · Decyzja i data wdrożenia.

## Rejestr

| Nr | Tytuł | Status |
|---|---|---|
| [TIP-0001](TIP-0001-noga-placowa-v02.md) | Składnik płacowy v0.2: fundusz płac / wygładzone zatrudnienie | Testowany na danych USA, poza aktywną metodą TLN-PLN |
| [TIP-0002](TIP-0002-mediana-wynagrodzen.md) | Składnik płacowy: mediana wynagrodzeń z rejestrów ZUS i MF | Szkic |
| [TIP-0003](TIP-0003-tln-pln-prospektywny.md) | Prospektywne odczyty TLN-PLN | Testowany lokalnie, bez daty wdrożenia |
| [TIP-0004](TIP-0004-staly-kurs-miesieczny.md) | Stały kurs rozliczeniowy w miesiącu kalendarzowym od I 2027 | Wdrożony 27.12.2026; obowiązuje od I 2027 |
