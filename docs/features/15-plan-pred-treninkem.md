# 15 Plán před tréninkem

Mockup https://claude.ai/artifact/8DhsCm8SJWfLQuhDHCyTgo (artboardy „Před tréninkem“), Roman schválil 2026-12-17.

## Co má dělat
„Začít trénink“ otevře `/trenink/zacit/[id]` ve třech krocích: **1 Plán → 2 Jak se cítím → 3 Start**.
- Krok 1: rozcvičení a poznámka trenéra, pak všechny cviky plánu. U každého „Dnes“ (plán) a „Minule“ (co bylo na stejném cviku naposledy).
- Pořadí a supersérie se ovládají stejně jako v přehledu během tréninku (spec 14): přetažení za úchyt, podržení nad jiným cvikem a puštění = supersérie, malý řetízek mezi cviky = rozpojit. „Vrátit podle plánu“ zruší úpravy.
- „Dál: jak se cítím“ → stávající check-in; „Zpět na plán“ úpravy drží. „Začít trénink“ trénink spustí s upraveným pořadím a supersériemi.

## Data
Bez migrace. Check-in formulář posílá skryté pole `layout` = `[{plan_index, superset}]` v novém pořadí (superset `null` = jak v plánu, `""` = rozpojeno, jinak písmeno). `startWorkout` ho ověří (musí to být permutace plánu) a podle něj nastaví `session_exercises.sort_order` a `superset`. Bez úprav se pole neposílá.

## Hotovo když…
- Přesunutý cvik a nová supersérie z kroku 1 jsou v režimu tréninku tak, jak je Roman nastavil.
