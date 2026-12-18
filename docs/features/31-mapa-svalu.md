# 31 US42 + US48 Mapa svalů s regenerací a výraznější levely partií

## Proč
Roman chtěl mapu těla obarvenou podle odpočinku (inspirace Fitbod) a k ní rovnou výraznější levely partií (US48). Vybral variantu A z mockupu (obě postavy vedle sebe a pod nimi seznam partií): https://claude.ai/artifact/GD16G3nLXMREGSHZhgikWG. Postavu vygeneroval Roman přes AI ve futuristickém stylu, obrysy svalů jsou obkreslené ručně.

## Co to dělá
- **Profil › Partie**: místo seznamu partií nahoře postava zepředu a zezadu. Každý sval je obarvený podle regenerace své partie:
  - oranžová = zatížená (prvních 40 % doby regenerace),
  - světle oranžová = regeneruje,
  - ametyst = připravená,
  - šedá = zanedbaná (přes 10 dní nebo pod 30 % obvyklého objemu, jako u rezavé partie) nebo zatím netrénovaná.
- Pod postavou řádek pro každou partii (seřazené podle připravenosti): level ve velkém čtverci s gradientem, titul, stav regenerace, lišta XP do dalšího levelu, kolik sérií chybí do dalšího levelu a titulu.
- Klepnutí na sval nebo řádek rozbalí detail: regenerace v %, kdy naposledy, série za 7 dní a celkem. Vybraný sval je na postavě obtažený.
- Skryté partie (Nastavení › Hra) se nebarví ani nezobrazují.

## Regenerace
Hrubé pravidlo, ne fyziologie: partie potřebuje 36 h + 4 h za každou pracovní sérii posledního tréninku, kde byla, nejméně 48 h, nejvíc 96 h. Počítá `muscleMap()` v `src/lib/game/recovery.ts` ze stavu hry (`getGame`).

## Obrázky
`public/body/front-v1.webp` a `back-v1.webp` (400×700, výřez z Romanova obrázku). Obrysy svalů v `src/lib/game/body-paths.ts` (vygenerované skriptem `atlas/mapa-svalu/svaly-obrys.py` v souborech projektu). Při změně obrázku uložit pod novým `-vN` názvem.

## Data
Bez migrace.

## Hotovo když…
- V Profilu je postava s barevnými svaly podle posledních tréninků a pod ní partie s levely.
- Klepnutí na sval rozbalí správnou partii a sval se obtáhne.
- Partie trénovaná dnes je oranžová, po pár dnech ametystová.
