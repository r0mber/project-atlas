# 11 Napojení coache přímo na Atlas (MCP)

Trenér (samostatný Claude projekt) si data čte a plány zapisuje sám přes vlastní konektor. Odpadá ruční kopírování protokolu a JSON plánu. Import a export v appce zůstávají jako záloha.

## Co má dělat
- Atlas má MCP server na adrese `/api/mcp` (Streamable HTTP, knihovna `mcp-handler`).
- Coach ho má připojený jako **vlastní konektor** (Custom connector) v Claude s hlavičkou `Authorization: Bearer <ATLAS_MCP_TOKEN>`.
- Nástroje (seznam podle toho, co si coach sám řekl):

| Nástroj | Co dělá |
|---|---|
| `atlas_overview` | dnešní datum, posledních 5 tréninků, dny od posledního, tréninky za 7/28 dní, běžící trénink, fronta v pořadí, kdy naposled která partie, váha (trend), poslední složení těla a obvod pasu, tréninková zátěž ve zkratce, týdenní série po partiích za 4 týdny |
| `list_workouts` | odcvičené tréninky, volitelně od–do |
| `get_workout_protocol` | protokol `atlas.protocol/v1` (plán × skutečnost) jednoho tréninku, nebo všech v období (max 20), i s hodnocením coache |
| `get_exercise_progress` | historie jednoho cviku (top série, max kg, e1RM, objem, série, rekordy), volitelně od–do |
| `get_catalog` | číselník + kolikrát a kdy naposled se cvik dělal, nejlepší hodnota, poznámka coache |
| `get_body_weight` | váha z check-inů i ranních měření v jednom trendu, volitelně od–do |
| `get_body_composition` | celá historie složení těla (obvod pasu, svaly, tuk % a kg, voda, BMI, BMR) + změna svalů, tuku a pasu za 4 a 12 týdnů, volitelně od–do |
| `get_weekly_volume` | série po partiích a počet tréninků po týdnech, až 26 týdnů |
| `get_training_load` | tréninková zátěž (session RPE × minuty) po trénincích a týdnech, ACWR, monotonie, strain, viz [33](33-treninkova-zatez.md) |
| `get_queue` | fronta s celým plánem každého tréninku |
| `queue_workouts` | přidá plán `atlas.plan/v1` do fronty (append), nebo nahradí frontu (replace) |
| `update_queued_workout` | přepíše jeden trénink ve frontě |
| `remove_from_queue` | sundá jeden trénink z fronty |
| `add_exercise` | přidá cvik do číselníku (nikdy nepřepíše ani nesmaže existující) |
| `set_workout_review` | zapíše hodnocení odcvičeného tréninku, ukáže se v souhrnu tréninku |
| `set_exercise_note` | trvalá technická poznámka ke cviku, ukáže se v režimu tréninku |

- Nic se nemaže: „nahradit frontu“ a „odebrat“ jen přepnou stav na `skipped`, jako tlačítko v appce.
- Validace je stejná jako u importu (`queuePlan` v `src/lib/data/queue-plan.ts` sdílí import i MCP). Chybu dostane coach jako text a opraví plán.

## Obrazovky
- Souhrn tréninku (`/historie/[id]`): karta **Hodnocení trenéra**, když ho coach zapsal.
- Režim tréninku: pod názvem cviku zvýrazněná **poznámka trenéra** ke cviku (u nahrazeného cviku poznámka náhrady).

## Data
Migrace `20261221000000_coach_notes.sql` (spustit ručně v SQL Editoru):
- `workout_sessions.coach_review text`, `coach_review_at timestamptz`
- `exercises.coach_note text`

Bez migrace appka i čtecí nástroje fungují, jen zápis hodnocení a poznámky vrátí coachovi „spusť migraci“.

## Bezpečnost
- Endpoint je mimo přihlašovací proxy, chrání ho tajný token `ATLAS_MCP_TOKEN` (min. 32 znaků, porovnání v konstantním čase). Bez proměnných vrací 503, se špatným tokenem 401.
- Do databáze jde přes `SUPABASE_SECRET_KEY` (jen na serveru). Ten obchází RLS, proto: uživatel je první e-mail z `ALLOWED_EMAILS`, zápisy vždy nastaví a filtrují `user_id`, a nástroje umí jen to, co je v tabulce výše (žádné SQL, žádné mazání).
- Data layer (`src/lib/data/`) bere klienta z `db()` v `src/lib/db.ts`: v appce přihlášený uživatel s cookie (RLS), v MCP klient nastavený přes `runWithDb` (AsyncLocalStorage).
- Proměnné jen pro **Production** ve Vercelu: náhledy zatím sahají na produkční databázi, takže tam MCP vypnuté (503).
- Token jde kdykoli vyměnit: nová hodnota ve Vercelu + redeploy + nová hodnota v konektoru.

## Nastavení (jednorázově)
1. Supabase → Project Settings → API Keys → **Secret keys** → vytvořit klíč (např. `atlas-mcp`) a zkopírovat (`sb_secret_…`).
2. Vymyslet token: dlouhý náhodný řetězec (např. z generátoru hesel, 40+ znaků, bez mezer).
3. Vercel → projekt → Settings → Environment Variables, jen **Production**: `SUPABASE_SECRET_KEY` a `ATLAS_MCP_TOKEN`. Pak Deployments → poslední produkční → Redeploy.
4. Spustit migrace `20261221000000_coach_notes.sql` a `20261222000000_service_role_grants.sql` (bez druhé hlásí coach „permission denied“).
5. Claude → Settings → Connectors → Add custom connector: název `Atlas`, URL `https://<produkční-doména>/api/mcp`, hlavička `Authorization` s hodnotou `Bearer <token>`.
6. V projektu coache konektor zapnout a nahrát nové `instrukce.md`.

## Hotovo když…
- Coach v novém chatu zavolá `atlas_overview` a vidí poslední tréninky a frontu.
- „Vyhodnoť poslední trénink“: coach načte protokol, zapíše hodnocení a to je vidět v Historii.
- „Naplánuj další trénink“: coach ukáže návrh, po OK ho zapíše a trénink je v appce nahoře na Domů.
