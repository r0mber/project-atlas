# 20 Přidat cvik v plánu před tréninkem

Navazuje na spec 15, 16 a 07. Roman 2026-12-17: v plánu před tréninkem (krok 1 „Plán“) chybí možnost přidat nový cvik. V režimu tréninku to jde (spec 07), tady má jít taky.

## Co má dělat
- Pod seznamem cviků tlačítko „Přidat cvik“. Otevře stejný panel jako v režimu tréninku: výběr z číselníku (hledání, partie, nový cvik do číselníku), pak série × opakování / sekundy × kg, nebo minuty u kardia.
- Přidaný cvik se objeví na konci seznamu se štítkem „přidaný“, jde přesunout, spojit do supersérie, rozbalit a upravit série jako ostatní. Ukáže „Minule“, pokud už byl.
- „Odebrat přidaný cvik“ ho vyhodí. „Vrátit podle plánu“ vrátí i přidané cviky.
- Plán trenéra zůstane beze změny.

## Data
Bez migrace. Při startu se přidaný cvik uloží stejně jako cvik přidaný v posilovně: `session_exercises.plan_index = null`, `added_plan` = jeho plán, `exercise_id` z číselníku. V protokolu je tedy jako přidaný (`added`), trenér ho uvidí.
- `layout` z formuláře má vedle `{plan_index, superset, sets?}` i `{added: {exercise_id, plan}, superset}` (max. 20). Server bere jen cviky z vlastního číselníku se stejným typem a název/kód přepíše z číselníku.

## Hotovo když…
- Přidám plank před startem, začnu trénink, plank je v režimu tréninku na místě, kam jsem ho dal, a v protokolu je jako přidaný.
