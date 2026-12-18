# 30 US43 Měsíční a roční rekapitulace

## Proč
Roman chce shrnutí měsíce a roku ve stylu „rok ve sportu“. Vybral variantu A z mockupu (karty jako příběhy) s tím, že poslední karta je detailní přehled z varianty B: https://claude.ai/artifact/GD16G3nLXMREGSHZhgikWG

## Obrazovky
- **Historie › Rekapitulace** (`/historie/rekapitulace?obdobi=2026-11` nebo `?obdobi=2026`). Přepínač Měsíc / Rok, šipky na předchozí a další období (ne do budoucnosti).
- Výchozí období: v prvních 7 dnech měsíce minulý měsíc, jinak aktuální (karta pak píše „zatím“).
- **Domů**: v prvních 7 dnech měsíce karta „Tvůj listopad je hotový“, pokud v minulém měsíci byl trénink.
- **Historie**: odkaz „Rekapitulace“ nad kalendářem.

## Karty (listují se tlačítky nebo přejetím prstem)
1. Počet tréninků, čas v posilovně, nejdelší pauza (měsíc) / týdny s tréninkem (rok), rozdíl proti minulému období.
2. Pracovní série, zvednuto celkem, srovnání (auto 1,5 t, slon 6 t, plejtvák 150 t), průměrné RPE.
3. Rekordy: cviky, jejichž nejlepší odhad 1RM v období překonal všechno předtím (jen cviky s dřívější historií), top 3.
4. Nejpracovitější partie (nejvíc sérií, případně posun levelu), nejméně trénovaná partie, oblíbený cvik.
5. Hra (jen se zapnutou hrou): XP za období, level před a po, nový titul, partie s největším posunem, nové odznaky.
6. Splnění plánu od trenéra (průměr plnění z XP výpočtu), trénink s nejvíc sériemi, týdny s tréninkem.
7. **Přehled**: 6 čísel s rozdílem proti minulému období, kalendář dnů s tréninkem (měsíc) nebo sloupce po měsících (rok), série podle partií, rekordy a hra.

Karty bez dat se vynechají. Období bez tréninku ukáže prázdný stav.

## Data
Bez migrace. `buildRecap()` a `recapCards()` v `src/lib/progress/recap.ts` z dokončených tréninků, sérií (`getProgressSets`) a stavu hry (`getGame`). Skryté partie (Nastavení › Hra) se nezobrazují.

## Hotovo když…
- Z Historie se otevře rekapitulace aktuálního (nebo minulého) měsíce, karty jdou listovat a poslední je přehled.
- Přepínač Rok ukáže celý rok se sloupci po měsících.
- Na Domů je v prvním týdnu měsíce odkaz na rekapitulaci minulého měsíce.
