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
  "notes": string?
}

NovýCvik = {
  "exercise_id": string,                // nový kód: malá písmena bez diakritiky, číslice a pomlčky, např. "landmine-press"
  "name": string,                       // český název, max 120
  "type": "strength" | "cardio",
  "muscle_group": "chest" | "back" | "shoulders" | "arms" | "legs" | "glutes" | "core" | "full_body" | "cardio",
  "equipment": "barbell" | "dumbbell" | "kettlebell" | "machine" | "cable" | "bodyweight" | "band" | "cardio_machine" | "other"
}
```
`?` = volitelné, klíč vynech úplně (nepiš `null`, kromě `weight_kg`).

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
  "exercises": [
    { "type": "strength", "name", "exercise_id"?, "status": "done"|"partial"|"skipped"|"replaced",
      "replaced_with"?, "replaced_with_id"?, "skip_reason"?, "skip_note"?, "pain"?, "added"?, "superset"?,
      "adjusted_sets"?: [ Série ],
      "sets": [ { "kind", "planned": Série | null, "reps", "duration_s"?, "weight_kg", "rpe"?,
                  "rest_s"?, "rest_planned_s"?, "note"?, "skipped"?, "skip_reason"?, "issues"?, "records"? } ],
      "notes"? },
    { "type": "cardio", "name", "exercise_id"?, "status", "replaced_with"?, "replaced_with_id"?, "skip_reason"?, "skip_note"?, "pain"?, "added"?,
      "duration_min", "distance_km"?, "avg_hr"?, "max_hr"?, "rest_s"?, "notes"? }
  ],
  "rest_summary"?: { "between_sets_avg_s": integer | null, "between_exercises_avg_s": integer | null, "total_min": integer },
  "session_rpe": 1–10 | null,
  "notes": string?
}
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
- Důvody (`skip_reason`): `time` nestíhám, `fatigue` únava, `pain` bolest nebo zranění, `occupied` obsazeno, `equipment` chybí vybavení, `other` jiné (vysvětlení v poznámce).
- `rest_s` u série je skutečná pauza po ní, v sekundách, až do další série celého tréninku. U poslední série cviku je to tedy pauza před dalším cvikem (přechod). U kardia `rest_s` = pauza po něm. `null` = poslední věc v tréninku.
- Jak se pauza měří: od dokončení série do dokončení další. U výdrží a kardia appka odečte jejich délku. U sérií na opakování je v pauze i provedení další série (obvykle 20–60 s), takže skutečný odpočinek je o něco kratší.
- `rest_planned_s` je pauza, kterou určil plán (ze série, jinak z cviku, jinak 90 s), pro srovnání.
- `rest_summary`: průměrná pauza mezi sériemi (i mezi cviky jedné supersérie), průměrná pauza mezi cviky a součet všech pauz v minutách.
