# Talent – zasady pracy dla agentów

Przed zmianami przeczytaj [CLAUDE.md](CLAUDE.md), [README.md](README.md) i właściwą dokumentację w `strona/`.

- Wszystkie źródła tekstów opisuje `strona/README.md`. Teksty głównej strony są w `strona/glowna/*.md` i w leadzie `strona/artykuly/jak-dziala-talent.md`; treści kalkulatorów w `strona/kalkulatory/*.md`. Ułatwiaj autorowi ręczną redakcję w Markdown; nie wpisuj dłuższego tekstu do HTML ani nie powielaj leadu.
- Pliki HTML w korzeniu generuje `prototyp/src/build_strona.py` (listy: `--list-outputs`, `--list-sources`). Edytuj źródła, potem uruchom builder. Nie zmieniaj bezpośrednio plików wygenerowanych.
- Nie zmieniaj opublikowanych wartości historycznych ani formuły Talenta w ramach zmian redakcyjnych. Zmiany metodologii wymagają TIP.
- Nie nadpisuj niezatwierdzonych zmian autora. Przed zakończeniem pokaż zakres zmian i uruchom właściwe testy, w tym `node --test prototyp/tests/test_kalkulator_umowy.cjs` dla kalkulatora.
- Nie publikuj zmian bez wyraźnej decyzji autora.
