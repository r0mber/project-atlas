# 32 – Tréninková zátěž (US45)

## Proč
Roman trénuje nepravidelně (někdy 3 dny po sobě, někdy pauza). Trenér chce mít podklad, kdy přidat, kdy ubrat a kdy zařadit deload. Atlas **nic nedoporučuje**, jen počítá a posílá čísla. Metoda session RPE (Foster), hlavní metrika; TRIMP z tepu přijde až s hodinkami.

## Zadání
- Obrazovka **Dokončit trénink**: výběr RPE celého tréninku 1–10 s nápovědou „Jak těžký byl trénink jako celek? Ideálně zadej 10–30 min po konci.“ (sdílená komponenta `src/components/session-rpe-picker.tsx`).
- **Historie › trénink**: tlačítko „Doplnit RPE“ / „Upravit RPE“ vedle „Upravit čas“ (akce `updateSessionRpe`). Jde i smazat (znovu klepnout na vybrané číslo a uložit).
- Ukládá se do existujícího `workout_sessions.session_rpe` → **žádná migrace**.
- Délka = `duration_min` (od začátku do konce tréninku, zaokrouhleno na minuty).

## Výpočet (`src/lib/progress/load.ts`)
- `load = session_rpe × duration_min` (AU), zaokrouhleno na celé. Bez `session_rpe` se nic neodhaduje: `load: null`, `missing_rpe: true`, počítá se do `missing_count` týdne.
- Týden = pondělí–neděle (Europe/Prague), stejně jako `get_weekly_volume`.
- Akutní: `acute_7d` = součet za posledních 7 dní včetně dneška (klouzavě), `week_to_date` = aktuální kalendářní týden.
- Chronická: `chronic_6w` = průměrný týdenní součet za předchozích 6 ukončených týdnů (bez aktuálního). Když je dat méně než 6 týdnů, průměruje se přes ukončené týdny od prvního týdne se zátěží (`chronic_weeks`), aby začátek historie nebyl uměle nízký.
- `acwr = acute_7d / chronic_6w`. Dokud nejsou aspoň 4 ukončené týdny dat, `null` s `acwr_reason: "insufficient_history"`; při chronické zátěži 0 `"no_chronic_load"`.
- Po týdnech navíc `chronic_6w` a `acwr` toho týdne (součet týdne / průměr 6 týdnů před ním) pro graf.
- Monotonie = průměr denní zátěže / směrodatná odchylka (populační) za 7 dní týdne, dny bez tréninku = 0. Strain = týdenní součet × monotonie. Pro běžící týden `null`, při nulové zátěži `null`.

## V appce
- **Historie**: v seznamu u tréninku „· 420 AU“ (nebo „bez RPE“), v detailu pod délkou „RPE 7 · zátěž 420 AU“.
- **Progres › Statistiky › Tréninková zátěž**: dlaždice Akutní (7 dní), Tento týden, Chronická, ACWR; graf posledních 12 týdnů: sloupce = týdenní součty, čára = chronický průměr, pod grafem ACWR po týdnech. Klepnutím na sloupec se ukáže detail týdne (tréninky, kolik bez RPE, chronická, ACWR, monotonie, strain). Žádné barvy typu „nebezpečí“, žádná doporučení.
- Protokol `atlas.protocol/v1`: nové volitelné pole `session_load` (AU, `null` bez RPE); i v textovém exportu.

## Konektor (MCP)
- `get_training_load` (`from`, `to`, YYYY-MM-DD, výchozí posledních 12 týdnů):
  - `sessions`: `[ { workout_id, title, date, duration_min, session_rpe, load, missing_rpe } ]` (nejnovější první)
  - `weeks`: `[ { week_start, load_sum, sessions, missing_count, monotony, strain, chronic_6w, acwr, running? } ]`
  - `current`: `{ acute_7d, week_to_date, chronic_6w, chronic_weeks, acwr, acwr_reason?, missing_rpe_7d }` (vždy k dnešku)
- `atlas_overview.training_load`: `current` ve zkratce.

## Později (až budou data z hodinek, US38/US40)
- Ke každému tréninku volitelně `trimp` z tepu (Banister nebo Edwards podle zón). Vrací se vedle session RPE, hlavní metrikou zůstává session RPE. Stejné týdenní součty a ACWR i pro TRIMP, oddělené.

## Hotovo když…
- RPE jde zadat na konci i doplnit/změnit v historii a zátěž se přepočítá.
- Statistiky ukazují graf a čísla, trenér je dostane přes `get_training_load` a v `atlas_overview`.
