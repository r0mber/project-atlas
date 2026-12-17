# 16 Úpravy plánu před tréninkem a vizuální „Minule“

Navazuje na spec 15. Roman 2026-12-17: v plánu před tréninkem chce cvik rozbalit a drobně upravit (série, opakování, kg) a vidět „Minule“ vizuálně. Plán trenéra se nesmí přepsat: trenér musí vidět, co naplánoval on a co jsem odcvičil já.

## Co má dělat
- Silový cvik v kroku 1 jde rozbalit. Každá série má krokovače: opakování (nebo sekundy) a kg (–  = vlastní váha). „+ Série“, „− Série“, „Podle trenéra“.
- Upravený cvik má štítek „upraveno“ a řádek „Trenér: …“ s původním plánem.
- Pod sériemi pruhy po sériích: minule (šedě) vs. dnes (gradient), s hodnotami.
- V režimu tréninku se série předvyplní z mé úpravy.

## Data
Migrace `20261223000000_adjusted_plan.sql`: `session_exercises.adjusted_plan jsonb` (null = podle trenéra). Spustit v obou databázích (produkce i testovací pro Preview).
- Plán trenéra zůstává v `workout_sessions.workout` a v `SessionExercise.original`, `plan` = náhrada ?? úprava ?? trenér.
- Protokol: `planned` u série je vždy plán trenéra (u náhrady plán náhrady), nové `adjusted_sets` u cviku = moje úprava. Textový export přidá řádek „Před tréninkem jsem si upravil: …“. `docs/trainer/atlas-format.md` popisuje `adjusted_sets` (nahrát trenérovi).

## Hotovo když…
- Upravím kg u cviku, začnu trénink, předvyplněná váha je moje a v protokolu je `planned` od trenéra a `adjusted_sets` moje.
