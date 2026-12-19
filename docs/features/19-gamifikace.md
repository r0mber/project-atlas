# 19 Gamifikace: XP, úrovně, série, vlastnosti, odznaky, výzvy

Návrh: https://claude.ai/artifact/5BVFcZ1eNkQx5QkU9TswCj, mockup: https://claude.ai/artifact/6K2maQ25Uc4FU5yq6DXyfK. Roman 2026-12-17 rozhodl postavit všechny 4 fáze najednou, v jednom PR.

## Základní pravidlo
Trénink se nikdy nepřizpůsobuje hře. Trenér plánuje jen podle dat a dohodnutého plánu. Výzvy jsou malý volitelný bonus uvnitř plánu a nemění cviky, série, váhy ani objem. XP nikdy neodměňuje odchylku od plánu (rekord se počítá jen při RPE série ≤ plánované RPE + 1). Nesplnění nic nestojí, XP se nikdy neodečítá.

## Co má dělat
- **XP za trénink** (`src/lib/game/engine.ts`):
  - základ 40 (trénink aspoň 20 min a 6 pracovních sérií, jednou za den),
  - 4 XP za pracovní sérii (max 30 sérií; kardio = minuty / 5),
  - plnění plánu 40 × podíl (vynechání kvůli bolesti, obsazení a vybavení je neutrální),
  - 20 XP za cvik s rekordem (max 3, až od 4. tréninku daného cviku),
  - XP za splněné výzvy,
  - bonus série 10 × týdny (max 50) tréninku, kterým se splní týdenní cíl,
  - XP za odznaky získané tímto tréninkem.
- **Úroveň**: z úrovně L na L+1 stojí 200 + 150·L XP. Tituly: Začátečník (1–4), Amatér (5–9), Pokročilý (10–14), Sportovec (15–19), Elita (20–29), Legenda (30+).
- **Týdenní série**: týdny po sobě se splněným cílem (výchozí 2 tréninky, nastavitelné 1–5). Krátký trénink (pod 20 min nebo pod 6 sérií) se počítá jako půl. Pauza (nemoc, dovolená) max 4× za 12 týdnů: série se nepřeruší ani neroste.
- **Vlastnosti 0–100**:
  - Síla: změna e1RM za 8 týdnů proti 8 předtím,
  - Kondice: minuty kardia a výdrží za týden,
  - Konzistence: splněné týdny z 12,
  - Disciplína: plnění plánu za 10 tréninků,
  - Symetrie: podíl partií, které nejsou zanedbané,
  - Technika: čisté pracovní série za 10 tréninků.

  První 3 týdny se ukazuje „sbírám data“.
- **Partie**: úroveň = floor(√(série/10)), nikdy neklesá; vlastní XP, lišta a tituly viz spec 24. „Zanedbaná“ = víc než 10 dní bez tréninku nebo pod 30 % obvyklého objemu. Celé tělo se dělí mezi nohy, záda a střed těla. Partie jde v Nastavení vyřadit ze hry.
- **Odznaky**: katalog `atlas.badges/v1` od trenéra (první katalog 27 odznaků je v migraci). Pravidla jsou pevné typy (viz `docs/trainer/atlas-format.md`). Vyhodnocují se nad celou historií. Tajné odznaky (`hidden`) se ukazují jako „???“, dokud nejsou získané.
- **Výzvy od trenéra**: volitelné pole `challenge` u cviku v plánu (nejvýš 2 na trénink). V režimu tréninku se ukáže karta „Výzva od trenéra“ na začátku cviku (`reveal: "start"`) nebo po n-té pracovní sérii (`{"after_set": n}`). Kartu jde znovu otevřít čipem u cviku. Splnění appka pozná sama z dat (u typu `manual` tlačítky Splnil/Nesplnil) a ukáže krátké oznámení. Nahrazený cvik = výzva zrušena, vynechaný = nedosaženo.

## Obrazovky
- **Souhrn tréninku** má dvě stránky (přepínač nahoře, `?stranka=xp`): **Vysvědčení** beze změny a **XP a postup**. Na druhé je karta „+N XP“ s rozpisem, týdnem, pruhem úrovně, novými odznaky a výsledky výzev (každá výzva je odkaz na svůj cvik na stránce Vysvědčení, US66), dál můj profil teď (úroveň, série), vlastnosti a 3 odznaky, ke kterým mám nejblíž.
- **Domů**: proužek s úrovní, XP, sérií a tečkami týdne (odkaz na Profil); pod partiemi řádek se zanedbanými partiemi.
- **Profil** (nová záložka dole): úroveň a titul, série, XP po týdnech, radar vlastností, partie s úrovněmi, odznaky s postupem, výzvy od trenéra (odkaz rovnou na cvik v souhrnu tréninku).
- **Proklik z výzvy na cvik (US66)**: výzva na stránce XP a postup i v Profilu vede na Vysvědčení k cviku, kterého se týkala (kotva `#cvik-<id>`, cvik se zvýrazní rámečkem). U cviku je řádek „Výzva: název · výsledek“ a text výzvy (co bylo cílem), takže pod ním jdou hned porovnat zapsané série.
- **Nastavení › Hra**: zapnout/vypnout zobrazení, týdenní cíl, pauza tento týden, partie ve hře.
- **Režim tréninku**: karta výzvy, čip „Výzva“ u cviku, oznámení „Výzva splněna“.

## Data
Migrace `supabase/migrations/20261224000000_gamifikace.sql` (spustit v TEST, pak v PROD):
- `user_settings` (týdenní cíl, zapnuto, skryté partie),
- `week_pauses` (pondělí týdne s pauzou),
- `badges` (katalog odznaků, unikátní `code` na uživatele, `active` místo mazání, `created_by` coach/atlas),
- `session_exercises.challenge_revealed_at`, `session_exercises.challenge_manual`.

XP, úroveň, série, vlastnosti, získané odznaky i výsledky výzev se **neukládají**. Počítají se při každém čtení čistou funkcí `computeGame()` z celé historie (`getGame()` v `src/lib/data/game.ts`). Změna vzorce, úprava nebo smazání tréninku tak vše přepočítá a nic se nerozjede. Přejmenování titulů nebo nová vlastnost = jen změna kódu.

Protokol: u cviku `challenge` (výsledek výzvy), nahoře `game` (XP, úroveň, série, nové odznaky). Plán: `challenge` u cviku.

MCP pro trenéra: `get_badges` (katalog + stav), `upsert_badges` (přidat nebo upravit odznaky, nic nemaže), protokoly obsahují `game` a `challenge`.

## Hotovo když…
- Po tréninku vidím XP s rozpisem a posun úrovně, na Domů proužek se sérií, v Profilu vlastnosti, partie a odznaky.
- V Nastavení změním týdenní cíl nebo dám pauzu a série se přepočítá.
- Plán s výzvou jde nahrát, výzva se v tréninku ukáže a po splnění dá XP.
- Trenér přes MCP vidí odznaky a může přidat nový.
