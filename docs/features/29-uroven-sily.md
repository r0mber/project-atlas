# 29 US44 Úroveň síly vůči tělesné váze

## Proč
Roman si vybral z inspirace jinými appkami (Strength Level, Liftoff) porovnání síly s tělesnou váhou. Varianta B z mockupu (karty cviků se štítkem úrovně a odznak celkové úrovně): https://claude.ai/artifact/GD16G3nLXMREGSHZhgikWG

## Co má dělat
- **Progres › Síla** (nová třetí záložka vedle Cviky a Statistiky).
- Nahoře odznak (štít) s celkovou úrovní `n/5`, název úrovně, aktuální tělesná váha a změna součtu poměrů za 3 měsíce.
- Karta pro každý hlavní cvik podle kódu z číselníku:
  - `mrtvy-tah` Mrtvý tah, `drep-velka-cinka` Dřep, `bench-press` Bench press, `pritahy-velke-cinky` Přítah, `tlak-nad-hlavu-stoj` Tlak nad hlavu.
  - Poměr = nejlepší odhad 1RM (Epley, pracovní série do 12 opakování) za posledních 90 dní ÷ vyhlazená tělesná váha.
  - Štítek úrovně (1 Začátečník, 2 Mírně pokročilý, 3 Pokročilý, 4 Expert, 5 Elita), odhad 1RM v kg, trend poměru za 3 měsíce, lišta postupu uvnitř úrovně a kolik kg chybí do další úrovně.
  - Cvik bez série za 90 dní nebo nikdy neodcvičený má kartu bez čísla s vysvětlením.
  - Klepnutí otevře graf cviku (odhad 1RM).
- Hranice úrovní (poměr, od kterého úroveň začíná: Mírně pokročilý / Pokročilý / Expert / Elita), zaokrouhlené podle běžných tabulek pro muže:
  - Mrtvý tah 1,0 / 1,5 / 2,0 / 2,75
  - Dřep 0,75 / 1,25 / 1,75 / 2,5
  - Bench press 0,5 / 1,0 / 1,5 / 2,0
  - Přítah 0,5 / 0,75 / 1,0 / 1,5
  - Tlak nad hlavu 0,4 / 0,6 / 0,85 / 1,1
- Celková úroveň = průměr pozic (úroveň + postup uvnitř) přes cviky, které mají úroveň.
- Bez zapsané tělesné váhy se místo karet ukáže výzva zapsat váhu.
- Jen informativní, trenér podle toho plán nemění.

## Data
Bez migrace. Počítá `strengthLevels()` v `src/lib/progress/strength.ts` ze stejných dat jako Progres (`getProgressSets`, `getBodyWeights`).

## Hotovo když…
- V Progresu je záložka Síla s odznakem a pěti kartami.
- U cviku s historií sedí poměr s odhadem 1RM v detailu cviku vyděleným váhou.
- Bez váhy se ukáže výzva, bez historie cviku karta „Zatím neodcvičeno“.
