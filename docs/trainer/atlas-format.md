# Formát dat appky Atlas

Tenhle soubor popisuje, jak si s appkou Atlas předáváme data. Ukázky jsou v souborech `atlas-plan-ukazka.json` a `atlas-protokol-ukazka.json`. Slouží jen jako vzor formátu: cviky a váhy v nich jsou vymyšlené, nevycházej z nich při plánování.

Cviky se vybírají z **číselníku** v souboru `atlas-cviky.md`. Každý cvik tam má stálý kód (`exercise_id`), podle kterého appka páruje historii a progres.

# Plán `atlas.plan/v1`

```
{
  "schema": "atlas.plan/v1",            // povinné, přesně takhle
  "created_at": "YYYY-MM-DD",           // dnešní datum
  "trainer_note": string?,              // vzkaz k plánu (max 2000 znaků)
  "new_exercises": [ NovýCvik ]?,       // jen když chceš cvik, který v číselníku není (max 20)
  "workouts": [                         // 1–10 tréninků v pořadí, obvykle 1–2
    {
      "title": string,                  // max 120 znaků, např. "Full body A"
      "focus": string?,                 // max 200
      "estimated_min": integer?,        // 5–300
      "warmup": string?,                // max 1000
      "cooldown": string?,              // max 1000
      "coach_notes": string?,           // max 2000
      "exercises": [ Cvik ]             // 1–40
    }
  ]
}

Cvik = SilovýCvik | Kardio

SilovýCvik = {
  "type": "strength",
  "exercise_id": string,                // kód z atlas-cviky.md (nebo z new_exercises), povinné
  "name": string,                       // název z číselníku, max 120
  "equipment": string?,                 // max 60
  "group": string?,                     // stejné písmeno = supersérie ("A", "B")
  "rest_s": integer?,                   // pauza po sérii, 0–900 s
  "per_side": boolean?,                 // opakování na stranu
  "notes": string?,                     // max 500
  "challenge": Výzva?,                  // volitelná výzva (nejvýš 2 na trénink), viz níže
  "sets": [ Série ]                     // 1–20
}

Série = {
  "kind": "warmup" | "working" | "backoff" | "drop" | "amrap",   // výchozí "working"
  "reps": integer?,                     // 1–100, cílová opakování (u rozsahu spodní hranice)
  "reps_max": integer?,                 // horní hranice rozsahu, >= reps
  "duration_s": integer?,               // výdrž v sekundách místo opakování
  "weight_kg": number | null,           // null = vlastní váha, 0–500
  "rpe": number?,                       // 1–10
  "rest_s": integer?,                   // přebije rest_s cviku
  "note": string?                       // max 300
}
// Každá série musí mít "reps" nebo "duration_s".

Kardio = {
  "type": "cardio",
  "exercise_id": string,                // kód z atlas-cviky.md, povinné
  "name": string,
  "duration_min": number,               // 1–300
  "distance_km": number?,
  "intensity": string?,                 // např. "zóna 2"
  "target_hr": { "min": integer, "max": integer }?,
  "notes": string?,
  "challenge": Výzva?
}

Výzva = {
  "id": string,                         // tvůj kód výzvy, max 80, např. "drep-ciste-5"
  "title": string,                      // krátký název, max 80
  "text": string,                       // co mám udělat, max 400
  "reveal": "start" | { "after_set": integer },   // kdy se ukáže: na začátku cviku, nebo po n-té pracovní sérii; výchozí "start"
  "goal": Cíl,
  "xp": integer                         // 20–100
}

Cíl (podle "type"):
  { "type": "set_reps", "set": integer | "last", "reps_gte": integer, "weight_kg_gte": number? }  // daná série aspoň tolik opakování (a kg)
  { "type": "all_sets", "reps_gte": integer?, "weight_kg_gte": number?, "no_issues": boolean? }  // všechny pracovní série (no_issues = bez problému v sérii)
  { "type": "total_reps", "gte": integer }        // součet opakování ve všech pracovních sériích
  { "type": "hold_s", "gte": integer }            // nejdelší výdrž v sekundách
  { "type": "rest_max_s", "lte": integer }        // všechny pauzy mezi sériemi cviku nejvýš tolik s
  { "type": "rpe_max", "lte": number }            // všechny pracovní série RPE nejvýš tolik
  { "type": "rpe_reps", "reps_gte": integer, "rpe_lte": number }   // aspoň jedna série s tolika opakováními při RPE nejvýš tolik
  { "type": "cardio", "duration_min_gte": number?, "distance_km_gte": number? }
  { "type": "manual" }                            // vyhodnotím sám tlačítkem Splnil / Nesplnil

NovýCvik = {
  "exercise_id": string,                // nový kód: malá písmena bez diakritiky, číslice a pomlčky, např. "landmine-press"
  "name": string,                       // český název, max 120
  "type": "strength" | "cardio",
  "muscle_group": "chest" | "back" | "shoulders" | "arms" | "legs" | "glutes" | "core" | "full_body" | "cardio",
  "equipment": "barbell" | "dumbbell" | "kettlebell" | "machine" | "cable" | "bodyweight" | "band" | "cardio_machine" | "other"
}
```
`?` = volitelné, klíč vynech úplně (nepiš `null`, kromě `weight_kg`).

## Výzvy
- Výzva je malý volitelný bonus uvnitř plánu. **Nikdy kvůli ní neměň cviky, série, opakování, váhy ani objem.** Cíl musí jít splnit tím, co v plánu už je.
- U hlavních cviků jen cíle na techniku a kontrolu (`all_sets` s `no_issues`, `rpe_max`, `rpe_reps`, `rest_max_s`), ne na víc kg nebo opakování nad plán.
- Nejvýš 2 výzvy na trénink. Nesplnění mě nic nestojí. Když něco bolí, výzvu přeskočím.

## Číselník cviků
- Každý cvik v plánu má `exercise_id` = kód z `atlas-cviky.md` a `name` = název z té tabulky. `type` musí sedět s typem v číselníku.
- Cvik, který v číselníku není: dej ho do `new_exercises` s novým kódem a v tréninku na něj odkaž stejným `exercise_id`. Appka ho při importu přidá do číselníku. Nejdřív ale zkontroluj, jestli tam už není pod jiným názvem.
- Kód, který není v číselníku ani v `new_exercises`, appka odmítne a plán nejde nahrát.
- Když tě požádám o doplnění číselníku, pošli seznam ve formátu `{"schema": "atlas.exercises/v1", "exercises": [ NovýCvik + volitelně "aliases": [string] ]}`. Appka přidá jen cviky, které ještě nezná.

# Protokol `atlas.protocol/v1` (co dostaneš z appky)

```
{
  "schema": "atlas.protocol/v1",
  "workout_title": string,
  "date": "YYYY-MM-DD",
  "started_at": ISO datum a čas, "finished_at": ISO datum a čas,
  "duration_min": integer,
  "days_since_last": integer | null,           // null = první trénink v appce
  "checkin": { "sleep": 1–5, "energy": 1–5, "soreness": 1–5, "pain": string?, "note": string?, "body_weight_kg": number? },
      // sleep 1 špatně…5 výborně, energy 1 bez energie…5 nabitý, soreness 1 nic…5 hodně
  "readiness"?: { "score": 0–100, "source": "checkin" | "watch", "baseline": 0–100 | null, "diff_vs_baseline": integer | null },
  "exercises": [
    { "type": "strength", "name", "exercise_id"?, "status": "done"|"partial"|"skipped"|"replaced",
      "replaced_with"?, "replaced_with_id"?, "skip_reason"?, "skip_note"?, "pain"?, "added"?, "superset"?,
      "adjusted_sets"?: [ Série ], "challenge"?: VýsledekVýzvy,
      "sets": [ { "kind", "planned": Série | null, "reps", "duration_s"?, "weight_kg", "rpe"?,
                  "rest_s"?, "rest_planned_s"?, "note"?, "skipped"?, "skip_reason"?, "issues"?, "records"? } ],
      "notes"? },
    { "type": "cardio", "name", "exercise_id"?, "status", "replaced_with"?, "replaced_with_id"?, "skip_reason"?, "skip_note"?, "pain"?, "added"?,
      "duration_min", "distance_km"?, "avg_hr"?, "max_hr"?, "rest_s"?, "notes"? }
  ],
  "rest_summary"?: { "between_sets_avg_s": integer | null, "between_exercises_avg_s": integer | null, "total_min": integer },
  "session_rpe": 1–10 | null,
  "session_load"?: integer | null,
  "notes": string?,
  "game"?: { "xp": integer, "level": integer, "title": string, "total_xp": integer, "streak_weeks": integer,
             "badges": [ { "code": string, "name": string } ],
             "muscle_groups"?: [ { "group": string, "label": string, "xp": integer, "level": integer, "title": string, "level_up": boolean } ] }
}

VýsledekVýzvy = { "id", "title", "xp", "result": "completed" | "failed" | "not_reached" | "void",
                  "value"?: { … co appka naměřila }, "revealed_at": ISO | null, "xp_awarded": integer }
```
- `planned` je to, co bylo v plánu od tebe, `null` znamená sérii navíc, kterou jsem přidal sám.
- `adjusted_sets`: před tréninkem jsem si u cviku upravil série, opakování nebo kg (např. jsem přidal váhu nebo sérii). Tvůj plán zůstává v `planned`, tohle je jen to, co jsem si sám připravil. Chybí = šel jsem podle tvého plánu.
- Cviky jsou v pořadí, v jakém jsem je skutečně odcvičil. V posilovně občas pořadí změním, třeba když je stanoviště obsazené.
- `exercise_id` je kód plánovaného cviku z číselníku, `name` jeho název. Chybí jen u cviků z doby před číselníkem.
- `status`: `done` hotovo, `partial` jen část sérií, `skipped` vynechal jsem, `replaced` nahradil jsem jiným cvikem.
- Nahrazený cvik: `replaced_with` je název náhrady, `replaced_with_id` její kód z číselníku. Plán náhrady (série × opakování × kg) jsem zadal v posilovně, je v `planned` u každé série.
- Vynechaný cvik: `skip_reason` je důvod, `skip_note` moje poznámka k němu.
- Vynechaná série: `"skipped": true` a `skip_reason`, `reps` a `weight_kg` jsou `null`. Série v plánu byla, ale neudělal jsem ji (cvik je pak `partial`). Poznámka k ní je v `note`.
- `issues` u série: co se v ní pokazilo, když neprošla čistě. `incomplete` nedotažené opakování, `spotted` pomohl spotter, `form` rozpadla se technika. Chybí = série prošla čistě (nebo jsem nic neoznačil).
- `records` u série: osobní rekord, který appka sama poznala. `weight` = nejtěžší váha na tolik opakování nebo víc, `e1rm` = nejlepší odhad maxima na 1 opakování.
- `added: true`: cvik jsem přidal v posilovně, v plánu nebyl (např. plank na konec). Jeho plán jsem zadal sám, je v `planned` u sérií.
- `superset`: písmeno supersérie, jak jsem ji opravdu cvičil. Supersérie můžu v posilovně spojit i rozpojit, takže se může lišit od `group` v plánu.
- `pain` u cviku: co bolelo nebo píchlo právě při tomhle cviku. `checkin.pain` je obecná bolest před tréninkem.
- `checkin.body_weight_kg`: moje tělesná váha v den tréninku, když jsem ji zadal.
- `readiness`: skóre připravenosti 0–100. `source` říká, odkud je: `checkin` = z mého check-inu (spánek 35 %, energie 40 %, svalovka 25 % obráceně), později `watch` = z hodinek (Samsung Energy score). `baseline` je můj průměr z posledních 10 měření **ze stejného zdroje** před tímto tréninkem (`null`, dokud nejsou aspoň 3), `diff_vs_baseline` = rozdíl. Zdroje nemíchej a neporovnávej mezi sebou, check-in je subjektivní pocit, tak mu dej odpovídající váhu. Jak s tím naložit v plánu, rozhoduješ ty.
- Důvody (`skip_reason`): `time` nestíhám, `fatigue` únava, `pain` bolest nebo zranění, `occupied` obsazeno, `equipment` chybí vybavení, `other` jiné (vysvětlení v poznámce).
- `rest_s` u série je skutečná pauza po ní, v sekundách, až do další série celého tréninku. U poslední série cviku je to tedy pauza před dalším cvikem (přechod). U kardia `rest_s` = pauza po něm. `null` = poslední věc v tréninku.
- Jak se pauza měří: od dokončení série do dokončení další. U výdrží a kardia appka odečte jejich délku. U sérií na opakování je v pauze i provedení další série (obvykle 20–60 s), takže skutečný odpočinek je o něco kratší.
- `rest_planned_s` je pauza, kterou určil plán (ze série, jinak z cviku, jinak 90 s), pro srovnání.
- `challenge` u cviku: jak dopadla tvoje výzva. `completed` splněno, `failed` nesplněno, `not_reached` cvik jsem vynechal nebo jsem k výzvě nedošel, `void` cvik jsem nahradil (výzva neplatí). `revealed_at` = kdy se mi ukázala.
- `session_rpe`: jak těžký byl trénink jako celek (1–10), zadávám na konci nebo později (ideálně 15–30 min po tréninku). `session_load` = `session_rpe` × `duration_min` (tréninková zátěž v AU), `null` když RPE chybí. Týdenní součty, chronickou zátěž a ACWR vrací `get_training_load`. Atlas nic nedoporučuje, jen počítá.
- `game`: kolik XP jsem za trénink dostal, úroveň a týdenní série po něm a odznaky, které jsem tím získal. Jen pro informaci: **plán podle toho neupravuj.**
- `game.muscle_groups`: partie procvičené v tréninku. `xp` = kolik XP partie dostala (10 za pracovní sérii), `level` a `title` = úroveň a titul partie po tréninku, `level_up: true` = partie tímhle tréninkem postoupila. Úrovně všech partií vidíš i v `atlas_overview` (`muscle_group_levels`). Taky jen pro informaci, **trénink podle toho neměň.**
- `rest_summary`: průměrná pauza mezi sériemi (i mezi cviky jedné supersérie), průměrná pauza mezi cviky a součet všech pauz v minutách.

# Odznaky `atlas.badges/v1`

Katalog odznaků pro gamifikaci. Přes konektor: `get_badges` (katalog + co mám získané a jak daleko jsem), `upsert_badges` (přidá nové nebo upraví existující podle `code`). Nic se nemaže: odznak vyřadíš s `"active": false`. Před zápisem se mě zeptej.

```
{
  "schema": "atlas.badges/v1",
  "badges": [
    {
      "code": string,                   // malá písmena bez diakritiky, číslice a pomlčky, max 60
      "name": string,                   // max 60
      "description": string,            // max 200
      "icon": string?,                  // název ikony lucide (např. "trophy", "flame", "dumbbell"), jinak "award"
      "tier": "bronze" | "silver" | "gold",
      "xp": integer,                    // 0–200
      "hidden": boolean?,               // tajný: do získání se ukazuje jako "???"
      "active": boolean?,               // false = vyřazený
      "rule": Pravidlo
    }
  ]
}

Pravidlo (podle "type"; vše se počítá z celé historie):
  { "type": "workouts_total", "gte": n }                     // počet tréninků
  { "type": "streak_weeks", "gte": n }                       // nejdelší týdenní série
  { "type": "level", "gte": n }                              // úroveň
  { "type": "e1rm", "exercise_id": kód, "gte": kg }          // nejlepší odhad 1RM
  { "type": "e1rm_bw", "exercise_id": kód, "gte": násobek }   // 1RM / poslední tělesná váha
  { "type": "e1rm_sum", "exercise_ids": [kódy], "gte": kg }   // součet 1RM více cviků (2–10)
  { "type": "weight", "exercise_id": kód, "gte": kg, "reps_gte": n? }   // váha aspoň na n opakování (výchozí 1)
  { "type": "reps", "exercise_id": kód, "gte": n, "weight_kg_gte": kg? } // opakování v jedné sérii
  { "type": "hold_s", "exercise_id": kód, "gte": s }         // nejdelší výdrž
  { "type": "group_sets_total", "group": partie, "gte": n }  // pracovní série partie celkem
  { "type": "group_level", "group": partie, "gte": n }       // úroveň partie = floor(√(série/10))
  { "type": "tonnage_total", "gte": kg, "group": partie? }   // zvednuto celkem (kg × opakování)
  { "type": "records_total", "gte": n }                      // osobní rekordy celkem
  { "type": "adherence_streak", "gte": n }                   // tréninky po sobě se 100% plněním plánu
  { "type": "challenges_completed", "gte": n }               // splněné výzvy
  { "type": "cardio_minutes_total", "gte": min }
  { "type": "clean_sets_total", "gte": n }                   // pracovní série bez problému (issues)
  { "type": "comeback", "days_gte": n }                      // návrat po aspoň n dnech pauzy
  { "type": "workout_time", "before": "HH:MM"?, "after": "HH:MM"?, "count": n }  // tréninky začaté před/po čase
  { "type": "all" | "any", "rules": [ Pravidlo ] }           // kombinace (všechna / aspoň jedno)
```
Partie (`group`): `chest`, `back`, `shoulders`, `arms`, `legs`, `glutes`, `core`, `full_body`, `cardio`.

# Cíle `atlas.goals/v1`

Cíle, na kterých se se mnou domluvíš. Appka z dat počítá, jak daleko od nich jsem, a splněný cíl sama označí `achieved` s datem. Cíle nedávají XP a nejsou důvod měnit plán. Přes konektor: `get_goals` (cíle + aktuální hodnota a progres), `upsert_goals` (přidá nové nebo upraví podle `code`). Nic se nemaže: cíl vyřadíš s `"status": "dropped"`. **Zapisuj jen po mém souhlasu.**

```
upsert_goals({ "goals": [ Cíl, ... ] })   // max 50 najednou, každý cíl posílej celý

Cíl:
{
  "code": string,                 // malá písmena bez diakritiky, číslice a pomlčky, max 60; podle něj se cíl upravuje
  "title": string,                // max 80, česky, krátce: "Bench 100 kg"
  "type": Typ,
  "exercise_id": kód | null,      // povinné u e1rm, sets_reps_weight, reps (silový cvik z číselníku); jinak vynech
  "target": Cílová hodnota,       // podle typu, viz níže
  "due": "YYYY-MM-DD" | null,     // termín, volitelný
  "status": "active" | "achieved" | "dropped",   // volitelný: bez něj zůstane uložený stav (nový = active)
  "achieved_at": "YYYY-MM-DD"?,   // jen ke "status": "achieved", jinak doplní dnešek
  "note": string | null           // volitelná poznámka, max 500
}

Typ a cílová hodnota (target):
  "e1rm"              { "kg": n }                                        // odhad 1RM (Epley, série do 12 op.)
  "sets_reps_weight"  { "sets": n, "reps": n, "kg": n, "rpe_max": n? }   // např. 5×3×85 @RPE ≤ 8 v jednom tréninku
  "reps"              { "reps": n, "kg": n? }                            // opakování v jedné sérii, volitelně s váhou ≥ kg
  "body_weight"       { "kg": n, "direction": "up" | "down" }            // vyhlazený trend váhy, ne jedno vážení
  "waist_cm"          { "max_cm": n }                                    // pas nepřekročí hodnotu (trend)
  "workouts_count"    { "count": n, "since": "YYYY-MM-DD" }              // počet tréninků od data (do due)
  "manual"            {}                                                 // splním a označím ručně
```

Jak appka počítá (`get_goals` vrací `current`, `current_label`, `progress` 0–1, `days_to_due`):
- Silové cíle: `current` = nejlepší výkon za posledních 12 týdnů. Splněno, když to splní trénink **od založení cíle**. U `rpe_max` se počítají jen série se zapsaným RPE do limitu.
- `body_weight` a `waist_cm`: vyhlazený trend od založení cíle. `waist_cm`: když jsem při založení nad limitem, je splněno, až se pod něj dostanu; jinak k termínu, pokud trend limit nepřekročil (`over_limit` = teď nad limitem).
- `manual` nemá progres (`progress: null`).

Příklad:
```json
{ "goals": [
  { "code": "bench-5x3x85", "title": "Bench 5×3×85", "type": "sets_reps_weight", "exercise_id": "bench-press",
    "target": { "sets": 5, "reps": 3, "kg": 85, "rpe_max": 8 }, "due": "2027-03-31" },
  { "code": "shyby-7", "title": "7 shybů", "type": "reps", "exercise_id": "shyby", "target": { "reps": 7 } },
  { "code": "treninky-q1", "title": "25 tréninků do konce března", "type": "workouts_count",
    "target": { "count": 25, "since": "2027-01-01" }, "due": "2027-03-31" }
] }
```
