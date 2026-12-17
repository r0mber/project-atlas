# 06 Minule u cviku, oprava swipe u RPE, stažení protokolu

## Co má dělat
- **Minule u cviku** (návrh trenéra US8): na obrazovce tréninku je pod názvem cviku karta „Minule · před N dny“ se sériemi z posledního dokončeného tréninku, kde byl ten cvik: opakování (nebo sekundy) × kg a RPE, rozcvičovací a jiné než pracovní série jsou označené. U kardia délka, vzdálenost a průměrný tep.
  - Párování podle kódu cviku z číselníku, a to podle toho, co se opravdu dělalo (náhrada), takže funguje i po nahrazení. Cviky bez kódu (staré záznamy) se párují podle názvu.
  - Vynechané série se neukazují, vynechané cviky se nepočítají.
  - Když cvik děláš poprvé: „Tenhle cvik děláš poprvé.“
- **Oprava swipe**: tah prstem po řadě tlačítek RPE (nebo po jakékoli řadě, která se posouvá do strany) už nepřepne na jiný cvik.
- **Stažení protokolu**: v souhrnu dokončeného tréninku tlačítko „Stáhnout jako soubor .json“ uloží `atlas-protokol-RRRR-MM-DD.json`.

### Úprava 2026-12-17 (varianta B z návrhu)
- Karta jde sbalit klepnutím na hlavičku (pamatuje si to pro všechny cviky). Sbalená ukáže jeden řádek: před první sérií váhy a opakování z minula, potom „Dnes +2,5 kg proti minule“.
- Rozbalená porovnává série: u každé dva pruhy, minule šedě a dnes v barvě Atlasu, série, které zbývají, čárkovaně podle plánu. Vpravo rozdíl (kg, opakování nebo sekundy). Dole pruh objemu dnes proti minule. Rozcvičky se do porovnání nepočítají.

## Obrazovky
- `/trenink`: karta Minule pod názvem cviku.
- `/historie/[id]`: tlačítko Stáhnout v panelu Protokol pro trenéra.

## Data (tabulky, sloupce, RLS)
Bez migrace. `getLastTimes()` v `src/lib/data/progress.ts` čte `session_sets` a `session_exercises` dokončených tréninků, klíč cviku počítá `exerciseKey()` v `src/lib/workout/last-time.ts` (stejně na serveru i v prohlížeči, aby fungovala i náhrada během tréninku).

## Hotovo když…
- U cviku, který byl v dřívějším tréninku, jsou vidět série z posledního tréninku, i když byl tehdy nebo dnes nahrazený.
- U nového cviku je text „poprvé“.
- Tah po RPE nepřepíná cvik, swipe jinde funguje dál.
- Na telefonu se protokol stáhne jako .json soubor.
