/**
 * Exercise catalog (číselník cviků): shared types, labels, the default set and
 * helpers. No imports on purpose: `scripts/generate-exercise-catalog.mts` runs
 * this file directly in Node to generate the SQL seed and the trainer file.
 */

export type ExerciseType = "strength" | "cardio";

export const MUSCLE_GROUPS = {
  chest: "Hrudník",
  back: "Záda",
  shoulders: "Ramena",
  arms: "Paže",
  legs: "Nohy",
  glutes: "Hýždě",
  core: "Střed těla",
  full_body: "Celé tělo",
  cardio: "Kardio",
} as const;
export type MuscleGroup = keyof typeof MUSCLE_GROUPS;

export const EQUIPMENT = {
  barbell: "Velká činka",
  dumbbell: "Jednoručky",
  kettlebell: "Kettlebell",
  machine: "Stroj",
  cable: "Kladka",
  bodyweight: "Vlastní váha",
  band: "Guma",
  cardio_machine: "Kardio stroj",
  other: "Jiné",
} as const;
export type Equipment = keyof typeof EQUIPMENT;

export const EXERCISE_TYPES = { strength: "Silový", cardio: "Kardio" } as const;

/** One exercise of the catalog. `code` is the stable id the trainer and the plan use. */
export type CatalogExercise = {
  /** Database id (uuid). */
  id: string;
  code: string;
  name: string;
  type: ExerciseType;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  /** Other names, lowercase. Used to match old plans and history written by name. */
  aliases: string[];
  archived: boolean;
  /** Standing technique cue from the coach, shown in workout mode. */
  coachNote?: string | null;
};

export type DefaultExercise = Omit<CatalogExercise, "id" | "archived">;

const s = (
  code: string,
  name: string,
  muscleGroup: MuscleGroup,
  equipment: Equipment,
  aliases: string[] = [],
): DefaultExercise => ({ code, name, type: "strength", muscleGroup, equipment, aliases });
const c = (code: string, name: string, aliases: string[] = []): DefaultExercise => ({
  code,
  name,
  type: "cardio",
  muscleGroup: "cardio",
  equipment: "cardio_machine",
  aliases,
});

/** Starting catalog. Codes must never change once used; add new ones instead. */
export const DEFAULT_EXERCISES: DefaultExercise[] = [
  // Chest
  s("bench-press", "Bench press", "chest", "barbell", ["benchpress", "tlak na rovné lavici"]),
  s("bench-press-sikma", "Bench press na šikmé lavici", "chest", "barbell", ["incline bench press"]),
  s("tlak-jednorucek-lavice", "Tlak s jednoručkami na rovné lavici", "chest", "dumbbell", ["dumbbell bench press"]),
  s("tlak-jednorucek-sikma", "Tlak s jednoručkami na šikmé lavici", "chest", "dumbbell", ["incline dumbbell press"]),
  s("rozpazky-jednorucky", "Rozpažky s jednoručkami", "chest", "dumbbell", ["dumbbell fly"]),
  s("krizeni-kladek", "Křížení kladek", "chest", "cable", ["cable crossover"]),
  s("tlak-hrudnik-stroj", "Tlak na hrudník na stroji", "chest", "machine", ["chest press"]),
  s("peck-deck", "Peck deck", "chest", "machine", ["butterfly"]),
  s("kliky", "Kliky", "chest", "bodyweight", ["push-up", "push up"]),
  s("dipy", "Dipy na bradlech", "chest", "bodyweight", ["dipy", "kliky na bradlech"]),
  // Back
  s("mrtvy-tah", "Mrtvý tah", "back", "barbell", ["deadlift"]),
  s("rumunsky-mrtvy-tah", "Rumunský mrtvý tah", "back", "barbell", ["rdl", "romanian deadlift"]),
  s("shyby", "Shyby", "back", "bodyweight", ["pull-up", "pull up"]),
  s("shyby-s-gumou", "Shyby s gumou", "back", "band", ["shyby s odporovou gumou"]),
  s("shyby-podhmatem", "Shyby podhmatem", "back", "bodyweight", ["chin-up", "chin up"]),
  s("australske-shyby", "Australské shyby", "back", "bodyweight", ["inverted row"]),
  s("stahovani-horni-kladky", "Stahování horní kladky", "back", "cable", ["lat pulldown", "stahování kladky"]),
  s("pritahy-spodni-kladky", "Přítahy spodní kladky vsedě", "back", "cable", ["seated cable row"]),
  s("pritahy-velke-cinky", "Přítahy velké činky v předklonu", "back", "barbell", ["barbell row"]),
  s("pritahy-jednorucky", "Přítahy jednoručky v předklonu", "back", "dumbbell", [
    "přítahy jednoruček v předklonu",
    "dumbbell row",
  ]),
  s("pritahy-t-osy", "Přítahy T-osy", "back", "barbell", ["t-bar row"]),
  s("pritahy-stroj", "Přítahy na stroji", "back", "machine", ["machine row"]),
  s("face-pull", "Face pull", "back", "cable", ["facepull"]),
  s("hyperextenze", "Hyperextenze", "back", "bodyweight", ["zpětné hyperextenze"]),
  // Shoulders
  s("tlak-nad-hlavu-stoj", "Tlak velké činky nad hlavu vestoje", "shoulders", "barbell", ["overhead press", "ohp"]),
  s("tlak-jednorucek-nad-hlavu-sede", "Tlak jednoruček nad hlavu vsedě", "shoulders", "dumbbell", [
    "seated dumbbell press",
  ]),
  s("tlak-nad-hlavu-stroj", "Tlak nad hlavu na stroji", "shoulders", "machine", ["shoulder press"]),
  s("arnold-press", "Arnold press", "shoulders", "dumbbell"),
  s("upazovani-jednorucky", "Upažování s jednoručkami", "shoulders", "dumbbell", ["lateral raise", "upažování"]),
  s("upazovani-kladka", "Upažování na kladce", "shoulders", "cable", ["cable lateral raise"]),
  s("predpazovani", "Předpažování s jednoručkami", "shoulders", "dumbbell", ["front raise"]),
  s("zadni-ramena-stroj", "Zadní ramena na stroji", "shoulders", "machine", ["reverse fly", "reverse peck deck"]),
  s("krceni-ramen", "Krčení ramen s jednoručkami", "shoulders", "dumbbell", ["shrugs"]),
  // Arms
  s("bicepsovy-zdvih-velka", "Bicepsový zdvih s velkou činkou", "arms", "barbell", ["barbell curl"]),
  s("bicepsovy-zdvih-jednorucky", "Bicepsový zdvih s jednoručkami", "arms", "dumbbell", ["dumbbell curl"]),
  s("kladivovy-zdvih", "Kladivový zdvih", "arms", "dumbbell", ["hammer curl"]),
  s("bicepsovy-zdvih-kladka", "Bicepsový zdvih na kladce", "arms", "cable", ["cable curl"]),
  s("scottova-lavice", "Bicepsový zdvih na Scottově lavici", "arms", "barbell", ["preacher curl"]),
  s("triceps-kladka", "Tricepsové stahování kladky", "arms", "cable", ["triceps pushdown"]),
  s("triceps-nad-hlavu-kladka", "Tricepsový tlak nad hlavu na kladce", "arms", "cable", ["overhead triceps extension"]),
  s("francouzsky-tlak", "Francouzský tlak", "arms", "barbell", ["skull crusher"]),
  s("bench-press-uzky", "Bench press úzkým úchopem", "arms", "barbell", ["close grip bench press"]),
  s("dipy-lavicka", "Dipy na lavičce", "arms", "bodyweight", ["bench dips"]),
  // Legs
  s("drep-velka-cinka", "Dřep s velkou činkou", "legs", "barbell", ["dřep", "back squat"]),
  s("celni-drep", "Čelní dřep", "legs", "barbell", ["front squat"]),
  s("goblet-drep", "Goblet dřep", "legs", "kettlebell", ["goblet squat"]),
  s("leg-press", "Leg press", "legs", "machine", ["legpress", "nožní lis"]),
  s("hack-drep", "Hack dřep", "legs", "machine", ["hack squat"]),
  s("vypady-jednorucky", "Výpady s jednoručkami", "legs", "dumbbell", ["výpady", "lunges"]),
  s("bulharsky-drep", "Bulharský dřep", "legs", "dumbbell", ["bulgarian split squat"]),
  s("vystupy-na-bednu", "Výstupy na bednu", "legs", "dumbbell", ["step-up", "step up"]),
  s("predkopavani", "Předkopávání na stroji", "legs", "machine", ["leg extension"]),
  s("zakopavani", "Zakopávání na stroji", "legs", "machine", ["leg curl"]),
  s("vypony-stoj", "Výpony ve stoje", "legs", "machine", ["calf raise", "výpony"]),
  s("vypony-sed", "Výpony vsedě", "legs", "machine", ["seated calf raise"]),
  s("abdukce-stroj", "Abdukce na stroji", "legs", "machine", ["hip abduction"]),
  s("addukce-stroj", "Addukce na stroji", "legs", "machine", ["hip adduction"]),
  // Glutes
  s("hip-thrust", "Hip thrust", "glutes", "barbell", ["hip thrusty"]),
  s("glute-bridge", "Glute bridge", "glutes", "bodyweight", ["most"]),
  s("kettlebell-swing", "Swing s kettlebellem", "glutes", "kettlebell", ["kb swing", "kettlebell swing"]),
  s("zanozovani-kladka", "Zanožování na kladce", "glutes", "cable", ["cable kickback"]),
  // Core
  s("plank", "Plank", "core", "bodyweight", ["prkno"]),
  s("bocni-plank", "Boční plank", "core", "bodyweight", ["side plank"]),
  s("dead-bug", "Dead bug", "core", "bodyweight"),
  s("bird-dog", "Bird dog", "core", "bodyweight"),
  s("pallof-press", "Pallof press", "core", "cable"),
  s("zvedani-nohou-vis", "Zvedání nohou ve visu", "core", "bodyweight", ["hanging leg raise"]),
  s("zkracovacky", "Zkracovačky", "core", "bodyweight", ["crunch", "sedy-lehy"]),
  s("zkracovacky-kladka", "Zkracovačky na kladce", "core", "cable", ["cable crunch"]),
  s("kolecko", "Kolečko na břicho", "core", "other", ["ab wheel"]),
  s("ruske-twisty", "Ruské twisty", "core", "bodyweight", ["russian twist"]),
  s("farmarska-chuze", "Farmářská chůze", "full_body", "dumbbell", ["farmer's walk", "farmers walk"]),
  // Cardio
  c("bezecky-pas-beh", "Běžecký pás – běh", ["běžecký pás", "běh na páse"]),
  c("bezecky-pas-kopec", "Běžecký pás – chůze do kopce", ["chůze do kopce", "incline walk"]),
  c("rotoped", "Rotoped", ["kolo", "stacionární kolo"]),
  c("veslo", "Veslo", ["veslovací trenažér", "rower"]),
  c("elipticky-trenazer", "Eliptický trenažér", ["eliptický", "orbitrek"]),
  c("schody", "Schodišťový trenažér", ["stairmaster", "schody"]),
  c("air-bike", "Air bike", ["assault bike"]),
  { code: "beh-venku", name: "Běh venku", type: "cardio", muscleGroup: "cardio", equipment: "other", aliases: ["běh"] },
  { code: "svihadlo", name: "Švihadlo", type: "cardio", muscleGroup: "cardio", equipment: "other", aliases: [] },
];

// ---- Helpers --------------------------------------------------------------------

/** Lowercase, no diacritics, single spaces. "Dřep  s Velkou činkou" -> "drep s velkou cinkou". */
export function normalizeName(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** Stable code from a name: "Dřep s velkou činkou" -> "drep-s-velkou-cinkou". */
export function codeFromName(name: string) {
  return normalizeName(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

export const CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Finds a catalog exercise by its name or one of its aliases (for data written before the catalog). */
export function matchByName<T extends Pick<CatalogExercise, "name" | "aliases">>(catalog: T[], name: string) {
  const wanted = normalizeName(name);
  if (!wanted) return undefined;
  return (
    catalog.find((e) => normalizeName(e.name) === wanted) ??
    catalog.find((e) => e.aliases.some((a) => normalizeName(a) === wanted))
  );
}

/** Search for the picker: every word of the query must be in the name, code or an alias. */
export function searchCatalog<T extends Pick<CatalogExercise, "name" | "code" | "aliases">>(catalog: T[], query: string) {
  const words = normalizeName(query).split(" ").filter(Boolean);
  if (!words.length) return catalog;
  return catalog.filter((e) => {
    const haystack = normalizeName([e.name, e.code, ...e.aliases].join(" "));
    return words.every((w) => haystack.includes(w));
  });
}

/**
 * The catalog as Markdown for the trainer's Claude project (file `atlas-cviky.md`).
 * Generated in the app (Číselník cviků → Pro trenéra) and by the script for docs/trainer.
 */
export function catalogMarkdown(catalog: Omit<DefaultExercise, "aliases">[], date: string) {
  const lines = [
    "# Číselník cviků Atlasu",
    "",
    `Stav k ${date}, ${catalog.length} cviků. Tenhle soubor vytváří appka Atlas (Nastavení → Číselník cviků → Pro trenéra).`,
    "",
    "V plánu každý cvik odkazuje na číselník přes `exercise_id` = kód z prvního sloupce. Do `name` piš název z tabulky.",
    "Appka podle `exercise_id` páruje historii a progres, takže kód musí přesně sedět.",
    "Cvik, který v číselníku není, navrhni v plánu v `new_exercises` (viz atlas-format.md). Appka ho při importu přidá.",
    "",
  ];
  for (const [group, label] of Object.entries(MUSCLE_GROUPS)) {
    const items = catalog
      .filter((e) => e.muscleGroup === group)
      .sort((a, b) => a.name.localeCompare(b.name, "cs"));
    if (!items.length) continue;
    lines.push(`## ${label}`, "", "| exercise_id | Název | Typ | Vybavení |", "|---|---|---|---|");
    for (const e of items) {
      lines.push(`| \`${e.code}\` | ${e.name} | ${e.type} | ${EQUIPMENT[e.equipment]} |`);
    }
    lines.push("");
  }
  lines.push(
    "Typ: `strength` = silový cvik (série), `cardio` = kardio (minuty). Typ v plánu musí odpovídat typu v číselníku.",
    "",
    `Partie (\`muscle_group\`): ${Object.entries(MUSCLE_GROUPS)
      .map(([k, v]) => `\`${k}\` ${v}`)
      .join(", ")}.`,
    "",
    `Vybavení (\`equipment\`): ${Object.entries(EQUIPMENT)
      .map(([k, v]) => `\`${k}\` ${v}`)
      .join(", ")}.`,
    "",
  );
  return lines.join("\n");
}

/** Catalog entry of a planned exercise: by its code, or by name for plans written before the catalog. */
export function resolvePlanned<T extends Pick<CatalogExercise, "code" | "name" | "aliases">>(
  catalog: T[],
  exercise: { exercise_id?: string; name: string },
) {
  if (exercise.exercise_id) return catalog.find((e) => e.code === exercise.exercise_id);
  return matchByName(catalog, exercise.name);
}
