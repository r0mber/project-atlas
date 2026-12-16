# 04 Progres u cviků a kalendář

## Co má dělat
Z dokončených tréninků ukáže, jak se zlepšuju u každého cviku (grafy a osobní rekordy), a v Historii kalendář odcvičených dnů s frekvencí.

## Obrazovky
- **Progres (`/progres`)**: seznam všech cviků, které jsem dělal (naposledy cvičené nahoře): kolikrát, kdy naposledy, nejlepší hodnota. Pohárek = v posledním tréninku padl rekord.
- **Detail cviku (`/progres/cvik?nazev=…`)**:
  - přepínač ukazatele (`&m=`): **Max kg**, **Odhad 1RM**, **Objem**. Cviky bez váhy: **Max opakování**, **Opakování celkem**. Výdrže: **Nejdelší výdrž**,
  - čárový graf, jeden bod = jeden trénink. Klepnutí nebo tažení prstem po grafu ukáže hodnotu, datum a nejlepší sérii toho tréninku. Fialový bod = nový rekord,
  - **Osobní rekordy**: dlaždice pro každý ukazatel (klepnutí otevře ten trénink) a tabulka „nejtěžší váha podle počtu opakování“ (1–15 opak.),
  - seznam tréninků s tím cvikem (nejnovější nahoře), klepnutí otevře souhrn.
- **Historie (`/historie`)**: nahoře kalendář měsíce (pondělí první, odcvičený den = barevné kolečko, klepnutí otevře souhrn, šipky mezi měsíci přes `?mesic=YYYY-MM`), pod ním průměr tréninků za týden (posledních 8 celých týdnů), kolik týdnů v řadě s tréninkem, celkový počet a sloupcový graf tréninků za posledních 12 týdnů. Pod tím zůstává seznam tréninků.

## Výpočty (`src/lib/progress/stats.ts`)
- Rozcvičovací série (`kind = warmup`) se nepočítají.
- Cvik = skutečně cvičený název (`replaced_with`, jinak `name`), takže náhrada se počítá k náhradnímu cviku. Proto je důležité, aby trenér držel stejné názvy cviků.
- Max kg = nejtěžší série s aspoň 1 opakováním. Objem = Σ váha × opakování. Odhad 1RM = Epley `váha × (1 + opakování / 30)`, jen ze sérií do 12 opakování.
- Datum a týden se počítají v pražském čase.

## Data
Bez migrace. Čte `session_sets` + `session_exercises` + `workout_sessions` (jen `status = done`, jen silové cviky) po stránkách po 1000 řádcích (`src/lib/data/progress.ts`). Grafy jsou vlastní SVG bez další knihovny.

## Později
- Rekordy přímo v souhrnu tréninku („nový rekord v dřepu“).
- Posílat trenérovi rekordy v protokolu.

## Hotovo když…
- [ ] Progres ukazuje všechny odcvičené cviky a detail má graf pro každý ukazatel.
- [ ] Klepnutí/tažení po grafu ukazuje hodnoty jednotlivých tréninků.
- [ ] Rekordy sedí s tím, co jsem opravdu zvedl.
- [ ] Historie ukazuje kalendář s odcvičenými dny a frekvenci, šipky přepínají měsíce.
- [ ] Na 390 px jde všechno ovládat palcem.
