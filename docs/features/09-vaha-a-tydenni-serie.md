# 09 Trend tělesné váhy a týdenní série podle partií

Návrhy trenéra US5 a US3. Obojí nahoře na stránce Progres, pod tím seznam cviků jako dosud.

## Co má dělat
- **Tělesná váha (US5)**: graf z vážení v check-inu (jen dokončené tréninky). Tečky = jednotlivá vážení (víc za den = poslední), čára = vyhlazený průměr (exponenciální, okno zhruba 7 dní, váženo počtem dní mezi váženími, protože se vážíš nepravidelně). Nahoře aktuální průměr a změna průměru za 30 dní. Od dvou vážení, jinak vysvětlivka.
- **Týdenní série (US3)**: tabulka partie × poslední 4 týdny (pondělí–neděle, tento týden zvýrazněný). Počítají se jen pracovní série silových cviků: bez rozcviček (`kind = warmup`) a vynechaných sérií. Partie podle číselníku cviků; cviky mimo číselník jsou „Nezařazené“, kardio se nepočítá.

## Data
Bez migrace. `getBodyWeights()` čte `workout_sessions.checkin.body_weight_kg`, týdenní série počítá `weeklySets()` v `src/lib/progress/weekly.ts` z `getProgressSets()` a `exercises.muscle_group`. Vyhlazení v `src/lib/progress/body.ts`.

## Hotovo když…
- Na Progresu je graf váhy s tečkami a čarou průměru (od 2 vážení).
- Tabulka ukazuje série na partii za tento a 3 předchozí týdny, rozcvičky se nepočítají.
