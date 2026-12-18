# Formát dat: plán a protokol

Atlas a AI trenér (samostatný Claude projekt) si předávají data ve dvou pevných JSON formátech:

| Směr | Formát | Kód |
|---|---|---|
| trenér → appka | **plán** `atlas.plan/v1` | `src/lib/schemas/plan.ts` |
| appka → trenér | **protokol** `atlas.protocol/v1` | `src/lib/schemas/protocol.ts` |

Zod schémata v kódu jsou zdroj pravdy. Při změně uprav i tenhle dokument a soubory trenéra v `docs/trainer/`. Změna, která rozbije starší JSON, = nová verze (`/v2`).

Konvence: názvy klíčů anglicky (snake_case), texty česky. Váha vždy v kg, pauzy v sekundách (`_s`), délka kardia v minutách (`_min`).

## Plán `atlas.plan/v1`

Plán **není týdenní rozvrh**, ale fronta příštích tréninků. Obvykle 1 trénink, max. 10. Appka je zařadí na konec fronty (nebo frontu nahradí) a jede se odshora.

```jsonc
{
  "schema": "atlas.plan/v1",        // povinné, přesně tahle hodnota
  "created_at": "2026-12-16",       // volitelné, YYYY-MM-DD
  "trainer_note": "…",              // volitelné, vzkaz k celému plánu
  "workouts": [                     // 1–10 tréninků v pořadí
    {
      "title": "Full body A",       // povinné, max 120 znaků
      "focus": "Dřep, bench",       // volitelné
      "estimated_min": 60,          // volitelné, odhad délky
      "warmup": "…",                // volitelné, text
      "cooldown": "…",              // volitelné, text
      "coach_notes": "…",           // volitelné, poznámky k tréninku
      "exercises": [ /* 1–40 cviků, viz níže */ ]
    }
  ]
}
```

### Silový cvik (`type: "strength"`)

| Klíč | Typ | Pozn. |
|---|---|---|
| `type` | `"strength"` | povinné |
| `exercise_id` | kód | kód cviku z číselníku (`exercises.code`). Ve schématu volitelné kvůli starým plánům, import ho vyžaduje (bez něj zkusí spárovat podle názvu) |
| `name` | text | povinné, název z číselníku |
| `equipment` | text | volitelné (velká činka, jednoručky, stroj…) |
| `group` | text | volitelné, stejné písmeno = supersérie/okruh (`"A"`) |
| `rest_s` | číslo | výchozí pauza po sérii v sekundách (0–900) |
| `per_side` | bool | opakování na každou stranu |
| `notes` | text | technika, upozornění |
| `sets` | pole | 1–20 sérií |
| `challenge` | objekt | volitelná výzva od trenéra (i u kardia), nejvýš 2 na trénink; formát v `docs/trainer/atlas-format.md`, spec `docs/features/19-gamifikace.md` |

Série:

| Klíč | Typ | Pozn. |
|---|---|---|
| `kind` | `warmup` \| `working` \| `backoff` \| `drop` \| `amrap` | výchozí `working` |
| `reps` | celé číslo | cílová opakování (u rozsahu spodní hranice) |
| `reps_max` | celé číslo | horní hranice rozsahu, např. 8–10 |
| `duration_s` | celé číslo | místo opakování u výdrží (plank) |
| `weight_kg` | číslo \| `null` | `null` = vlastní váha |
| `rpe` | 1–10 | cílová náročnost |
| `rest_s` | celé číslo | přebije `rest_s` cviku |
| `note` | text | |

Každá série musí mít `reps` nebo `duration_s`.

### Kardio (`type: "cardio"`)

| Klíč | Typ | Pozn. |
|---|---|---|
| `type` | `"cardio"` | povinné |
| `exercise_id` | kód | jako u silového cviku |
| `name` | text | povinné |
| `duration_min` | číslo | povinné |
| `distance_km` | číslo | volitelné |
| `intensity` | text | např. „zóna 2“, „sklon 10 %“ |
| `target_hr` | `{ "min": 120, "max": 140 }` | volitelné, tep |
| `notes` | text | |

### Číselník cviků

Plán odkazuje na cviky kódem (`exercise_id`), historie a progres se párují podle něj. Kód: malá písmena bez diakritiky, číslice, pomlčky (`drep-velka-cinka`), nikdy se nemění. Cvik mimo číselník trenér pošle v `new_exercises` (pole objektů `exercise_id`, `name`, `type`, `muscle_group`, `equipment`) a import ho přidá. Neznámý kód = import odmítnut. Číselník: tabulka `exercises`, spec [05-ciselnik-cviku.md](features/05-ciselnik-cviku.md). Seznam pro trenéra: `docs/trainer/atlas-cviky.md`, hromadné doplnění od trenéra ve formátu `atlas.exercises/v1` (`src/lib/schemas/exercises.ts`).

Protokol navíc (volitelné klíče): u cviku `exercise_id`, `replaced_with_id`, `skip_reason`, `skip_note`, `pain` (bolest u cviku), `added: true` (cvik přidaný v posilovně, není v plánu; `planned` u sérií je plán zadaný v posilovně), `superset` (písmeno supersérie, jak se opravdu cvičila: podle plánu, nebo spojená/rozpojená v posilovně); u série `issues` (`incomplete`, `spotted`, `form`); `records` (osobní rekord: `weight` = nejtěžší na tolik opakování nebo víc, `e1rm` = nejlepší odhad maxima); `skipped: true` + `skip_reason` (vynechaná plánovaná série, `reps` a `weight_kg` jsou `null`). Důvody: `time`, `fatigue`, `pain`, `occupied`, `equipment`, `other`. V check-inu `body_weight_kg` (tělesná váha).

Neznámé klíče appka odmítne (překlep se tak hned ukáže). Appka snese i JSON zabalený v bloku ```` ```json ````.

Ukázka formátu: [`docs/trainer/atlas-plan-ukazka.json`](trainer/atlas-plan-ukazka.json). Tlačítko „Vložit ukázku“ v Importu sestaví ukázkový plán z cviků, které jsou v číselníku (`src/lib/exercises/sample-plan.ts`).

## Protokol `atlas.protocol/v1`

Vznikne po tréninku, export je na obrazovce Souhrn (`/historie/[id]`, viz `docs/features/03-souhrn-a-export.md`). Popisuje, co se skutečně odcvičilo.

```jsonc
{
  "schema": "atlas.protocol/v1",
  "workout_title": "Full body A",
  "date": "2026-12-18",
  "started_at": "2026-12-18T17:05:00+01:00",
  "finished_at": "2026-12-18T18:07:00+01:00",
  "duration_min": 62,
  "days_since_last": 3,                  // null = první trénink
  "checkin": {                           // před tréninkem, 1–5
    "sleep": 4,                          // 1 špatně … 5 výborně
    "energy": 3,                         // 1 bez energie … 5 nabitý
    "soreness": 2,                       // 1 nic … 5 hodně
    "pain": "trochu levé rameno",        // volitelné
    "note": "…"                          // volitelné
  },
  "readiness": {                         // volitelné, připravenost 0–100 (spec 32)
    "score": 64,
    "source": "checkin",                 // checkin | watch, zdroje se nemíchají
    "baseline": 58,                      // můj průměr ze stejného zdroje, null = málo dat
    "diff_vs_baseline": 6
  },
  "exercises": [                         // v pořadí, v jakém byly skutečně odcvičeny
    {
      "type": "strength",
      "name": "Bench press",
      "status": "done",                  // done | partial | skipped | replaced
      "replaced_with": "…",              // jen u replaced
      "adjusted_sets": [ … ],            // volitelné, můj upravený plán před startem (spec 16); `planned` u sérií zůstává trenérův
      "sets": [
        {
          "kind": "working",
          "planned": { "reps": 8, "weight_kg": 50, "rpe": 8 },  // co bylo v plánu, null = série navíc
          "reps": 8,
          "weight_kg": 52.5,
          "rpe": 8.5,
          "rest_s": 135,                 // skutečná pauza po sérii do další série celého tréninku
          "rest_planned_s": 120,         // pauza podle plánu, pro srovnání
          "note": "…"
        }
      ],
      "notes": "…"
    },
    {
      "type": "cardio",
      "name": "Rotoped",
      "status": "done",
      "duration_min": 12,
      "distance_km": 5.1,
      "avg_hr": 132,
      "max_hr": 148,
      "rest_s": 240                      // pauza po kardiu
    }
  ],
  "rest_summary": {                      // souhrn pauz
    "between_sets_avg_s": 118,           // průměr mezi sériemi (i v rámci supersérie)
    "between_exercises_avg_s": 205,      // průměr mezi cviky
    "total_min": 26                      // součet všech pauz
  },
  "session_rpe": 7,                      // celková náročnost tréninku
  "session_load": 420,                   // zátěž = session_rpe × duration_min (AU), null bez RPE (spec 33)
  "notes": "Celkově dobré, na konci únava.",
  "game": {                              // volitelné, když je hra zapnutá (spec 19)
    "xp": 148, "level": 2, "title": "Začátečník", "total_xp": 420, "streak_weeks": 1,
    "badges": [{ "code": "prvni-krok", "name": "První krok" }],
    "muscle_groups": [                   // partie tréninku (spec 24): XP partie = série × 10
      { "group": "back", "label": "Záda", "xp": 80, "level": 2, "title": "Tovaryš", "level_up": true }
    ]
  }
}
```

U cviku může být `challenge`: výsledek výzvy z plánu (`id`, `title`, `xp`, `result` completed | failed | not_reached | void, `value`, `revealed_at`, `xp_awarded`).

### Pauzy

Appka ukládá čas dokončení každé série (`session_sets.completed_at`) a kardia (`session_exercises.cardio_done_at`). Všechno se seřadí na jednu časovou osu (`restTimeline()` v `src/lib/workout/logic.ts`):

- `rest_s` = od dokončení série do dokončení další věci v tréninku, minus délka té další věci, pokud ji známe (výdrž `duration_s`, kardio `duration_min`). U sérií na opakování je v pauze i jejich provedení.
- Poslední série cviku tak nese pauzu před dalším cvikem. Další věc ze stejné supersérie (`group`) se počítá jako „mezi sériemi“.
- Mezera delší než hodina = `null` (zapomenuté potvrzení, ne pauza).

`rest_planned_s`, `rest_summary` a `rest_s` u kardia jsou nepovinné klíče přidané později, starší protokoly jsou pořád platné `v1`.
