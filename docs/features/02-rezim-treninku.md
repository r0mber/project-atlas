# 02 Režim tréninku

## Co má dělat
Provede tréninkem z fronty: krátký check-in, pak cvik po cviku se sériemi předvyplněnými z plánu. Po potvrzení série se sám spustí timer pauzy. Pořadí cviků jde kdykoli změnit (stanoviště obsazené → jdu na jiný cvik). Všechno se ukládá do Supabase tak, aby z toho šel vygenerovat protokol `atlas.protocol/v1` (export je další funkce).

## Obrazovky
- **Domů:** „Začít trénink“ u dalšího tréninku. Když trénink běží, místo něj karta „Trénink běží → Pokračovat“. Statistiky „Poslední trénink“ a „Tento měsíc“ počítají dokončené tréninky.
- **Check-in (`/trenink/zacit/[id]`):** rozcvičení z plánu, spánek / energie / svalovka 1–5 (výchozí 3), co bolí, poznámka. „Začít trénink“ vytvoří záznam a otevře režim tréninku.
- **Režim tréninku (`/trenink`)**, celá obrazovka bez spodní lišty:
  - nahoře název, celkový čas tréninku, „Dokončit“; šipka zpět vede na Domů a trénink běží dál,
  - řada cviků (čipy): klepnutím přejdu na libovolný cvik, „Pořadí“ otevře seznam, kde cvik přetáhnu prstem za úchyt (na klávesnici šipkami),
  - karta cviku: poznámky trenéra, tlačítka **Později** (přesune cvik na konec a jde na další), **Nahradit** (jiný cvik místo plánovaného), **Vynechat** / **Vrátit**,
  - seznam sérií: hotové s tím, co jsem udělal, a plánem pod tím; klepnutím na hotovou sérii ji opravím nebo smažu,
  - zadání série: kg a opakování (u výdrží sekundy) s tlačítky −/+ (2,5 kg, 1 opak., 5 s), RPE 6–10 po půlkách, poznámka, „Potvrdit sérii“. Když u první série změním váhu, další série stejné váhy začínají na ní,
  - po posledních sériích „Přidat sérii navíc“ a „Další: …“,
  - kardio: čas, vzdálenost, průměrný a max. tep,
  - supersérie (stejné `group` v plánu) se střídají: výpady → plank → výpady → plank.
- **Timer pauzy:** dole, spustí se po potvrzení série (pauza ze série, jinak z cviku, jinak 90 s; 0 = bez pauzy). „−10 s“ a „+30 s“ (druhý řádek lišty, US65; zkrácení nejde pod nulu, pak pauza rovnou skončí), „Přeskočit“. Na konci vibrace a pípnutí. Přežije obnovení stránky.
- **Dokončit:** souhrn (čas, série, hotové cviky), celkové RPE 1–10, poznámka pro trenéra, „Uložit trénink“. Dole „Zrušit trénink bez uložení“ (s potvrzením), trénink se vrátí do fronty.

Během tréninku drží appka obrazovku rozsvícenou (Wake Lock), aby timer mohl zavibrovat. Při zamčeném telefonu prohlížeč JavaScript uspí, takže vibrace přijde až po odemčení (plné řešení až s offline režimem / nativní appkou).

Ukládání je hned v pozadí. Když se něco neuloží (slabý signál), objeví se červený pruh „Neuloženo … Zkusit znovu“. Série mají ID z appky, takže opakované uložení nic nezdvojí.

## Data
Migrace `supabase/migrations/20261217000000_workout_sessions.sql`. Všechny tabulky mají `user_id` (výchozí `auth.uid()`), zapnuté RLS s politikou `auth.uid() = user_id` a `grant … to authenticated`.

**`workout_sessions`** – jeden rozjetý / odjetý trénink

| Sloupec | Typ | Pozn. |
|---|---|---|
| `planned_workout_id` | uuid | odkaz do fronty |
| `title`, `workout` | text, jsonb | kopie tréninku z plánu (plán se může později změnit) |
| `status` | text | `in_progress` / `done` (`abandoned` se už nepoužívá: zrušený trénink se smaže i se sériemi); max. 1 `in_progress` |
| `started_at`, `finished_at` | timestamptz | |
| `checkin` | jsonb | `{ sleep, energy, soreness, pain?, note? }` |
| `session_rpe`, `notes` | numeric, text | z obrazovky Dokončit |

**`session_exercises`** – cviky tréninku

| Sloupec | Typ | Pozn. |
|---|---|---|
| `plan_index` | int | pozice v `workout.exercises` |
| `sort_order` | int | aktuální pořadí (mění se během tréninku) |
| `type`, `name` | text | |
| `replaced_with` | text | náhradní cvik |
| `skipped` | bool | vynechaný |
| `duration_min`, `distance_km`, `avg_hr`, `max_hr`, `cardio_done_at` | | výsledek kardia |

**`session_sets`** – zapsané série

| Sloupec | Typ | Pozn. |
|---|---|---|
| `exercise_id` | uuid | |
| `planned_index` | int | pozice v `exercise.sets`, `null` = série navíc |
| `kind` | text | jako v plánu |
| `reps` / `duration_s`, `weight_kg`, `rpe`, `note` | | skutečnost |
| `completed_at` | timestamptz | z rozdílu se počítá skutečná pauza do protokolu |

Fronta: start nastaví `planned_workouts.status = in_progress`, dokončení `done`, zrušení zpět `queued`.

Převod do protokolu: `buildProtocol()` v `src/lib/workout/protocol.ts` (stav cviku done / partial / skipped / replaced se dopočítá).

## Spuštění migrace v Supabase (jednou)
1. [supabase.com/dashboard](https://supabase.com/dashboard) → projekt Atlas → **SQL Editor** → **New query**.
2. Zkopíruj celý obsah souboru `supabase/migrations/20261217000000_workout_sessions.sql` (na GitHubu tlačítko „Copy raw file“), vlož a klikni **Run**. Má se ukázat „Success. No rows returned“. Práva (grant) jsou už v tomhle souboru.
3. Kontrola: **Table Editor** → jsou tam `workout_sessions`, `session_exercises`, `session_sets` a žádná nemá štítek „RLS disabled“.

## Později (mimo tohle PR)
- Export protokolu (JSON + text, Sdílet).
- Offline režim (trénink bez signálu, synchronizace).
- Přidání cviku, který v plánu vůbec není.

## Hotovo když…
- [ ] Z Domů jde přes check-in spustit trénink, Domů pak ukazuje „Trénink běží“.
- [ ] Série jsou předvyplněné z plánu, potvrzení spustí pauzu, „+30 s“ a „Přeskočit“ fungují, na konci vibrace.
- [ ] Jde přeskočit na libovolný cvik, přesunout ho „Později“ nebo přetáhnout v „Pořadí“ prstem; pořadí zůstane i po obnovení stránky.
- [ ] Hotovou sérii jde opravit i smazat; po obnovení stránky je všechno na místě.
- [ ] „Dokončit“ uloží trénink, zmizí z fronty a statistiky na Domů se změní. „Zrušit“ ho vrátí do fronty.
- [ ] Na telefonu (390 px) jde všechno ovládat palcem.
