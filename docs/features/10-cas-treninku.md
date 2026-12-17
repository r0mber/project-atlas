# 10 Ruční úprava času tréninku

Návrh trenéra US6. Datum, začátek, konec, délka a dny od minulého tréninku už v protokolu jsou (`date`, `started_at`, `finished_at`, `duration_min`, `days_since_last`) a zapisují se automaticky. Tady přibývá ruční oprava.

## Co má dělat
- V souhrnu tréninku (`/historie/[id]`) je pod názvem délka tréninku a tlačítko „Upravit čas“: datum, začátek a konec. Konec dřív než začátek = trénink přes půlnoc.
- Kontrola: konec po začátku, nejvýš 10 hodin, ne v budoucnu.
- Po uložení se přepočítá délka, dny od minulého tréninku, kalendář a protokol pro trenéra. Pauzy mezi sériemi se nemění (počítají se z časů zapsaných sérií).

## Data
Bez migrace. Akce `updateSessionTimes` mění `workout_sessions.started_at` a `finished_at` dokončeného tréninku.

## Hotovo když…
- V souhrnu jde změnit začátek a konec a protokol ukáže novou délku.
