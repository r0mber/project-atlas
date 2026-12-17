# Claude projekt „Osobní trenér“

Soubory pro samostatný Claude projekt, který dělá Romanovi trenéra a předává si data s Atlasem.

| Soubor | Kam v Claude projektu |
|---|---|
| `instrukce.md` | **Project instructions** (Instrukce projektu): vložit celý obsah |
| `atlas-format.md` | **Project knowledge** (Znalosti projektu): nahrát jako soubor |
| `atlas-cviky.md` | **Project knowledge**: nahrát jako soubor. Aktuální verzi (i s cviky, které přidáš) stáhneš v appce: Nastavení → Číselník cviků → Pro trenéra |
| `atlas-plan-ukazka.json` | **Project knowledge**: nahrát jako soubor |
| `atlas-protokol-ukazka.json` | **Project knowledge**: nahrát jako soubor |

Číselník cviků doplní trenér podle tvé posilovny: prompt je v [`prompt-ciselnik.md`](prompt-ciselnik.md) (do konverzace, ne do instrukcí).

Postup:
1. V Claude vytvoř projekt, např. **Osobní trenér**.
2. Do instrukcí vlož obsah `instrukce.md`.
3. Do znalostí nahraj čtyři soubory výše.
4. Začni konverzaci „Ahoj, pojďme začít“. Trenér udělá vstupní pohovor a shrne tvůj profil. Shrnutí ulož do znalostí projektu jako další soubor.
5. Připoj konektor **Atlas** (návod v `docs/features/11-napojeni-coache.md`, sekce Nastavení) a zapni ho v projektu. Trenér pak protokoly čte a plány zapisuje sám.
6. Bez konektoru: pro každý trénink vložíš protokol z Atlasu, domluvíte se, dostaneš JSON a vložíš ho v Atlasu přes **Import**.

Instrukce záměrně neříkají, jak trénovat. To je práce trenéra. Obsahují jen vstupní pohovor a pravidla předávání dat.

## Údržba
Při změně schématu v `src/lib/schemas/` uprav `atlas-format.md` a obě ukázky. Ukázky musí projít validací (`parsePlan` a `protocolSchema`) a cviky v nich musí být v číselníku. Po změně je potřeba soubory v Claude projektu nahrát znovu.

`atlas-cviky.md` a výchozí sada cviků v migraci se generují z `DEFAULT_EXERCISES` v `src/lib/exercises/catalog.ts`: `node scripts/generate-exercise-catalog.mts`. Kódy cviků se nikdy nemění.
