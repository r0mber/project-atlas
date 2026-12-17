# 08 Doporučená náhrada a osobní rekordy

Návrhy trenéra US1 a US4.

## Co má dělat
- **Doporučená náhrada (US1)**: v listu Nahradit jsou nahoře „Doporučené“ cviky ze stejné svalové partie (podle číselníku), pod nimi celý číselník. Při hledání jdou cviky stejné partie první. Klávesnice se při nahrazování sama neotevře, aby doporučení byla vidět. Náhrada se do protokolu zapisuje jako dosud (`replaced_with`, `replaced_with_id`).
- **Osobní rekordy (US4)**:
  - Rekord u cviku: **váha** = těžší než cokoli dřív na tolik opakování nebo víc; **odhad maxima** = lepší odhad 1RM (Epley, 1–12 opakování) než kdy dřív.
  - Počítají se pracovní série s váhou (ne rozcvička, ne vlastní váha, ne série na čas). Cvik dělaný poprvé rekordy nemá. Porovnává se s dřívějšími tréninky i s předchozími sériemi téhož tréninku.
  - Hned po zapsání série s rekordem: pruh „Nový osobní rekord!“ nahoře (zmizí po 8 s nebo klepnutím) a krátké zavibrování. V seznamu sérií „osobní rekord“.
  - V souhrnu tréninku štítek „Rekord“ u série, v protokolu `records: ["weight", "e1rm"]` u série, v textu „OSOBNÍ REKORD“.
  - Historie cviku v Progresu rekordy značí už dřív (body grafu, karta rekordů).

## Data
Bez migrace. Nejlepší výsledky počítá `getRecordBook()` v `src/lib/data/progress.ts` z dokončených tréninků, logika je v `src/lib/workout/records.ts` (stejná v tréninku i v souhrnu).

## Hotovo když…
- Při nahrazení bench pressu jsou nahoře cviky na hrudník.
- Série těžší než dřívější maximum ukáže pruh s rekordem a v souhrnu i protokolu je označená.
