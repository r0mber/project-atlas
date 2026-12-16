# 01 Import tréninku

## Co má dělat
Nahraje plán od AI trenéra (JSON `atlas.plan/v1`, viz `docs/schema.md`) do **fronty příštích tréninků**. Na Domů se pak ukáže další trénink s cviky a zbytek fronty.

## Obrazovky
- **Domů:** karta „Další trénink“ (název, zaměření, počet cviků, odhad délky, poznámky trenéra, seznam cviků se sériemi). Pod ní „Ve frontě“. Křížek vyřadí trénink z fronty. Tlačítko Import vpravo nahoře.
- **Import (`/import`):** pole na vložení JSON, „Vybrat soubor“ (.json/.txt), „Vložit ukázku“. Plán se kontroluje už při psaní: buď náhled tréninků, nebo česky srozumitelné chyby („trénink 1 › cvik 2 › série 3: …“). Když fronta není prázdná, volba „Přidat na konec“ / „Nahradit frontu“.
- „Začít trénink“ otevře režim tréninku, viz `02-rezim-treninku.md`.

## Data
Tabulka `planned_workouts` (migrace `supabase/migrations/20261216000000_planned_workouts.sql`):

| Sloupec | Typ | Pozn. |
|---|---|---|
| `id` | uuid | |
| `user_id` | uuid | výchozí `auth.uid()` |
| `position` | int | pořadí ve frontě (roste) |
| `status` | text | `queued` / `in_progress` / `done` / `skipped` |
| `title` | text | kopie `workout.title` |
| `workout` | jsonb | celý trénink z plánu |
| `trainer_note` | text | `trainer_note` z plánu |
| `plan_schema` | text | `atlas.plan/v1` |
| `imported_at` | timestamptz | |

RLS zapnuté, politiky select/insert/update/delete jen `auth.uid() = user_id`. Vyřazení z fronty nemaže, jen nastaví `skipped`.

Plán se validuje dvakrát: v prohlížeči (náhled) a znovu v serverové akci před zápisem.

## Spuštění migrace v Supabase (jednou)
1. Otevři [supabase.com/dashboard](https://supabase.com/dashboard) a svůj projekt Atlas.
2. V levém menu **SQL Editor** → **New query**.
3. Na GitHubu otevři soubor `supabase/migrations/20261216000000_planned_workouts.sql`, zkopíruj celý obsah a vlož ho do editoru.
4. Klikni **Run** (vpravo dole). Má se ukázat „Success. No rows returned“.
4b. Totéž zopakuj se souborem `20261216000001_planned_workouts_grants.sql` (práva pro přihlášeného uživatele, bez něj appka hlásí „permission denied“).
5. Kontrola: **Table Editor** → v seznamu je `planned_workouts` a u ní štítek, že RLS je zapnuté (ne „RLS disabled“).

## Hotovo když…
- [ ] Ukázkový plán jde vložit a na Domů se ukáže „Full body A“, ve frontě „Full body B“ a „Kardio + core“.
- [ ] Rozbitý JSON nebo chybějící pole ukáže srozumitelnou chybu a nic se neuloží.
- [ ] Křížek vyřadí trénink a fronta se posune.
- [ ] Na telefonu (390 px) jde všechno ovládat palcem, nic nepřetéká.
