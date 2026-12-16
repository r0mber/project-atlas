# Claude projekt „Osobní trenér“

Soubory pro samostatný Claude projekt, který dělá Romanovi trenéra a předává si data s Atlasem.

| Soubor | Kam v Claude projektu |
|---|---|
| `instrukce.md` | **Project instructions** (Instrukce projektu): vložit celý obsah |
| `atlas-format.md` | **Project knowledge** (Znalosti projektu): nahrát jako soubor |
| `atlas-plan-ukazka.json` | **Project knowledge**: nahrát jako soubor |
| `atlas-protokol-ukazka.json` | **Project knowledge**: nahrát jako soubor |

Postup:
1. V Claude vytvoř projekt, např. **Osobní trenér**.
2. Do instrukcí vlož obsah `instrukce.md`.
3. Do znalostí nahraj tři soubory výše.
4. Začni konverzaci „Ahoj, pojďme začít“. Trenér udělá vstupní pohovor a shrne tvůj profil. Shrnutí ulož do znalostí projektu jako další soubor.
5. Dál pro každý trénink nová konverzace: vložíš protokol z Atlasu, domluvíte se, dostaneš JSON a vložíš ho v Atlasu přes **Import**.

Instrukce záměrně neříkají, jak trénovat. To je práce trenéra. Obsahují jen vstupní pohovor a pravidla předávání dat.

## Údržba
Při změně schématu v `src/lib/schemas/` uprav `atlas-format.md` a obě ukázky. Ukázky musí projít validací (`parsePlan` a `protocolSchema`). Po změně je potřeba soubory v Claude projektu nahrát znovu.
