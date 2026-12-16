# 05 Číselník cviků, Nahradit a Vynechat

## Co má dělat
- **Číselník cviků**: každý cvik má stálý kód (`exercise_id`, např. `bench-press`), název, typ (silový/kardio), partii a vybavení. Plán i protokol odkazují na cvik kódem, ne názvem. Progres se páruje podle kódu.
- Výchozí sada 81 cviků (migrace). Další přidá trenér (prompt `docs/trainer/prompt-ciselnik.md` → JSON `atlas.exercises/v1` → Import od trenéra), přímo v plánu (`new_exercises`), nebo Roman ručně.
- **Import plánu** kontroluje, že každý cvik je v číselníku (nebo v `new_exercises`). Starší plány bez kódu se spárují podle názvu.
- **Nahradit**: výběr z číselníku (hledání, jen stejný typ), zadání plánu náhrady (série × opakování × kg, u kardia minuty), pak se zapisuje realita jako u běžného cviku. Cvik, který v číselníku chybí, jde přidat přímo z výběru.
- **Vynechat cvik** s důvodem (nestíhám, únava, bolest/zranění, obsazeno, chybí vybavení, jiné) a poznámkou.
- **Vynechat sérii**: jednotlivou plánovanou sérii (nebo všechny zbývající) s důvodem. V protokolu `skipped: true`.
- Obrazovka tréninku: **swipe** doleva/doprava = další/předchozí cvik; **plán cviku jde sbalit**, pak je u zápisu progress bar sérií.

## Obrazovky
- `/cviky` (z Nastavení): seznam podle partií s hledáním, přidat/upravit/archivovat cvik, „Pro trenéra“ (stáhnout/sdílet `atlas-cviky.md`), „Import od trenéra“.
- `/trenink`: listy Nahradit, Vynechat cvik, Vynechat sérii; sbalitelný plán + progress bar; swipe.
- `/progres/cvik?cvik=<kód>` (staré odkazy `?nazev=` fungují dál).

## Data (tabulky, sloupce, RLS)
Migrace `supabase/migrations/20261218000000_exercise_catalog.sql` (spustit ručně v Supabase SQL Editoru, jde spustit opakovaně):
- `exercises` (code unikátní na uživatele, name unikátní bez ohledu na velikost písmen, type, muscle_group, equipment, aliases, archived), RLS `user_id = auth.uid()`, grant pro `authenticated`, naplnění výchozí sadou pro existující uživatele.
- `session_exercises` + `exercise_id`, `replaced_exercise_id` (FK na `exercises`), `replacement` (jsonb plán náhrady), `skip_reason`, `skip_note`. Existující záznamy se spárují podle názvu.
- `session_sets` + `skipped`, `skip_reason`.

Výchozí sada je v `src/lib/exercises/catalog.ts`; `node scripts/generate-exercise-catalog.mts` z ní vygeneruje seed v migraci a `docs/trainer/atlas-cviky.md`.

## Hotovo když…
- Po migraci je v Nastavení → Číselník cviků 81 cviků, jde přidat a upravit cvik.
- Plán s neznámým `exercise_id` nejde nahrát, s `new_exercises` se nové cviky přidají.
- V tréninku jde nahradit cvik z číselníku se zadaným plánem, vynechat cvik i sérii s důvodem; vše je v protokolu.
- Swipe mezi cviky funguje, plán jde sbalit a progress bar ukazuje aktuální sérii.

## Doplněk: zpětná vazba trenéra na protokol
Migrace `supabase/migrations/20261219000000_set_issues_exercise_pain.sql`:
- `session_sets.issues` (text[]: `incomplete`, `spotted`, `form`): problém v sérii, v editoru série „Problém v sérii“.
- `session_exercises.pain`: bolest u konkrétního cviku, tlačítko „Bolest“ v tréninku.
- Tělesná váha v check-inu (`checkin.body_weight_kg`, jsonb, bez sloupce).
- `exercise_id` v protokolu se doplní i u cviků, které ztratily odkaz na číselník (párování podle názvu při načtení).
