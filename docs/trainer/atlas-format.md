# Formát dat appky Atlas

Tenhle soubor popisuje, jak si s appkou Atlas předáváme data. Ukázky jsou v souborech `atlas-plan-ukazka.json` a `atlas-protokol-ukazka.json`. Slouží jen jako vzor formátu: cviky a váhy v nich jsou vymyšlené, nevycházej z nich při plánování.

# Plán `atlas.plan/v1`

```
{
  "schema": "atlas.plan/v1",            // povinné, přesně takhle
  "created_at": "YYYY-MM-DD",           // dnešní datum
  "trainer_note": string?,              // vzkaz k plánu (max 2000 znaků)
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
  "name": string,                       // max 120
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
  "name": string,
  "duration_min": number,               // 1–300
  "distance_km": number?,
  "intensity": string?,                 // např. "zóna 2"
  "target_hr": { "min": integer, "max": integer }?,
  "notes": string?
}
```
`?` = volitelné, klíč vynech úplně (nepiš `null`, kromě `weight_kg`).

# Protokol `atlas.protocol/v1` (co dostaneš z appky)

```
{
  "schema": "atlas.protocol/v1",
  "workout_title": string,
  "date": "YYYY-MM-DD",
  "started_at": ISO datum a čas, "finished_at": ISO datum a čas,
  "duration_min": integer,
  "days_since_last": integer | null,           // null = první trénink v appce
  "checkin": { "sleep": 1–5, "energy": 1–5, "soreness": 1–5, "pain": string?, "note": string? },
      // sleep 1 špatně…5 výborně, energy 1 bez energie…5 nabitý, soreness 1 nic…5 hodně
  "exercises": [
    { "type": "strength", "name", "status": "done"|"partial"|"skipped"|"replaced", "replaced_with"?,
      "sets": [ { "kind", "planned": Série | null, "reps", "duration_s"?, "weight_kg", "rpe"?,
                  "rest_s"?, "rest_planned_s"?, "note"? } ],
      "notes"? },
    { "type": "cardio", "name", "status", "duration_min", "distance_km"?, "avg_hr"?, "max_hr"?, "rest_s"?, "notes"? }
  ],
  "rest_summary"?: { "between_sets_avg_s": integer | null, "between_exercises_avg_s": integer | null, "total_min": integer },
  "session_rpe": 1–10 | null,
  "notes": string?
}
```
- `planned` je to, co bylo v plánu, `null` znamená sérii navíc, kterou jsem přidal sám.
- Cviky jsou v pořadí, v jakém jsem je skutečně odcvičil. V posilovně občas pořadí změním, třeba když je stanoviště obsazené.
- `status`: `done` hotovo, `partial` jen část sérií, `skipped` vynechal jsem, `replaced` nahradil jsem jiným cvikem (`replaced_with`).
- `rest_s` u série je skutečná pauza po ní, v sekundách, až do další série celého tréninku. U poslední série cviku je to tedy pauza před dalším cvikem (přechod). U kardia `rest_s` = pauza po něm. `null` = poslední věc v tréninku.
- Jak se pauza měří: od dokončení série do dokončení další. U výdrží a kardia appka odečte jejich délku. U sérií na opakování je v pauze i provedení další série (obvykle 20–60 s), takže skutečný odpočinek je o něco kratší.
- `rest_planned_s` je pauza, kterou určil plán (ze série, jinak z cviku, jinak 90 s), pro srovnání.
- `rest_summary`: průměrná pauza mezi sériemi (i mezi cviky jedné supersérie), průměrná pauza mezi cviky a součet všech pauz v minutách.
