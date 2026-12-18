# 24 – Levely partií

## Proč
Roman chce, aby postup jednotlivých partií byl vidět víc: každá partie vlastní XP, lištu do další úrovně a titul, a po tréninku hlášku typu „Záda level 5“.

## Co to dělá
- **XP partie** = pracovní série × 10 (jen zobrazení; úroveň dál plyne ze sérií: floor(√(série/10)), tj. 10 sérií = 1, 40 = 2, 90 = 3, 160 = 4, 250 = 5). Nikdy neklesá. Celé tělo se dělí mezi nohy, záda a střed těla (po třetinách). Hlavní XP hráče se nemění.
- **Tituly partie** podle úrovně: Nováček (0), Učeň (1), Tovaryš (2), Řemeslník (3), Znalec (4), Mistr (5), Velmistr (7), Mýtus (10).
- **Profil › Partie**: místo mřížky čísel řádek pro každou partii: úroveň, titul, lišta XP do další úrovně (`120 / 300 XP`), kolik sérií chybí do další úrovně a jakého titulu. Rezavá partie (přes 10 dní nebo pod 30 % obvyklého objemu) má šedou úroveň a oranžový text.
- **Souhrn po tréninku › XP a postup**: karta „Partie v tomhle tréninku“. Nahoře zvýrazněné hlášky pro každou partii, která postoupila („Záda level 5 · Nový titul Mistr“), pod nimi všechny procvičené partie s `+XP` a lištou, kde je jasně vidět, kolik přidal tenhle trénink.
- Skryté partie (Nastavení › Hra) se nikde neukazují.
- **Coach přes MCP**: protokol má v bloku `game` nové pole `muscle_groups` (partie tréninku: XP, úroveň, titul, `level_up`), `atlas_overview` vrací `muscle_group_levels` (úroveň, titul, XP a kolik XP chybí do další úrovně u všech partií). Jen pro informaci, trénink se podle toho nemění.

## Data
Bez migrace. Vše počítá `computeGame()` (`src/lib/game/engine.ts`) z historie; konstanty a tituly v `src/lib/game/levels.ts`.

## Hotovo když…
- V Profilu má každá partie lištu do další úrovně a titul.
- Po tréninku, který posunul partii o úroveň, je na stránce XP a postup hláška „<Partie> level N“.
- Coach vidí úrovně partií v `atlas_overview` a v protokolu tréninku.
