import { z } from "zod";
import { exerciseCodeSchema } from "@/lib/schemas/plan";

/**
 * Goals agreed with the coach (atlas.goals/v1). Spec: docs/features/27-cile.md.
 * A goal stores only what to reach; progress is computed from the data (src/lib/goals/evaluate.ts).
 * Pure, usable on server and client.
 */
export const GOALS_SCHEMA_ID = "atlas.goals/v1";

export const GOAL_TYPES = [
  "e1rm",
  "sets_reps_weight",
  "reps",
  "body_weight",
  "waist_cm",
  "workouts_count",
  "manual",
] as const;
export type GoalType = (typeof GOAL_TYPES)[number];

export const GOAL_STATUSES = ["active", "achieved", "dropped"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

/** Types that belong to one catalog exercise (exercise_id required). */
export const EXERCISE_GOAL_TYPES: readonly GoalType[] = ["e1rm", "sets_reps_weight", "reps"];
export const isExerciseGoal = (type: GoalType) => EXERCISE_GOAL_TYPES.includes(type);

export const GOAL_TYPE_LABEL: Record<GoalType, string> = {
  e1rm: "Odhad 1RM",
  sets_reps_weight: "Série × opakování × kg",
  reps: "Opakování v sérii",
  body_weight: "Tělesná váha",
  waist_cm: "Obvod pasu",
  workouts_count: "Počet tréninků",
  manual: "Vlastní cíl",
};

export const GOAL_TYPE_HINT: Record<GoalType, string> = {
  e1rm: "Odhad maxima na 1 opakování z nejlepší série (do 12 opakování).",
  sets_reps_weight: "Např. 5×3×85 kg v jednom tréninku, volitelně s RPE nejvýš 8.",
  reps: "Např. 7 shybů v jedné sérii, volitelně s váhou.",
  body_weight: "Podle vyhlazeného trendu váhy, ne podle jednoho vážení.",
  waist_cm: "Pas nepřekročí hodnotu (podle trendu měření).",
  workouts_count: "Počet odcvičených tréninků od zvoleného dne.",
  manual: "Cokoli jiného, splněno označíš sám.",
};

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  active: "Aktivní",
  achieved: "Splněno",
  dropped: "Vyřazeno",
};

const day = z.iso.date({ message: "Datum ve tvaru YYYY-MM-DD." });
const int = (min: number, max: number) => z.number().int().min(min).max(max);

const common = {
  code: exerciseCodeSchema,
  title: z.string().trim().min(1).max(80),
  due: day.nullable().optional(),
  status: z.enum(GOAL_STATUSES).optional(),
  achieved_at: day.nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
};
const noExercise = z.null().optional();

/** One goal as the coach sends it (and as the app stores it). */
export const goalInputSchema = z.discriminatedUnion("type", [
  z
    .object({
      ...common,
      type: z.literal("e1rm"),
      exercise_id: exerciseCodeSchema,
      target: z.object({ kg: z.number().min(1).max(500) }).strict(),
    })
    .strict(),
  z
    .object({
      ...common,
      type: z.literal("sets_reps_weight"),
      exercise_id: exerciseCodeSchema,
      target: z
        .object({
          sets: int(1, 20),
          reps: int(1, 100),
          kg: z.number().min(0).max(500),
          rpe_max: z.number().min(1).max(10).optional(),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      ...common,
      type: z.literal("reps"),
      exercise_id: exerciseCodeSchema,
      target: z.object({ reps: int(1, 1000), kg: z.number().min(0).max(500).optional() }).strict(),
    })
    .strict(),
  z
    .object({
      ...common,
      type: z.literal("body_weight"),
      exercise_id: noExercise,
      target: z.object({ kg: z.number().min(30).max(300), direction: z.enum(["up", "down"]) }).strict(),
    })
    .strict(),
  z
    .object({
      ...common,
      type: z.literal("waist_cm"),
      exercise_id: noExercise,
      target: z.object({ max_cm: z.number().min(50).max(150) }).strict(),
    })
    .strict(),
  z
    .object({
      ...common,
      type: z.literal("workouts_count"),
      exercise_id: noExercise,
      target: z.object({ count: int(1, 1000), since: day }).strict(),
    })
    .strict(),
  z
    .object({
      ...common,
      type: z.literal("manual"),
      exercise_id: noExercise,
      target: z.object({}).strict().default({}),
    })
    .strict(),
]);

export type GoalInput = z.infer<typeof goalInputSchema>;
export type GoalTarget<T extends GoalType> = Extract<GoalInput, { type: T }>["target"];
/** Type with its matching target (keeps the discrimination that Pick<> would lose). */
export type GoalSpec = { [K in GoalType]: { type: K; target: GoalTarget<K> } }[GoalType];

/** A stored goal. */
export type Goal = GoalInput & {
  status: GoalStatus;
  achieved_at: string | null;
  due: string | null;
  note: string | null;
  exercise_id: string | null;
  created_by: "athlete" | "coach";
  /** Europe/Prague day the goal was created: performances from this day on count towards it. */
  created_day: string;
};

/** Readable messages for a failed parse, with the path ("goals.0.target.kg: ..."). */
export function goalIssues(error: z.ZodError, prefix = "") {
  return error.issues.map((i) => `${[prefix, ...i.path].filter((p) => p !== "").join(".")}: ${i.message}`);
}

// ---- Labels ----------------------------------------------------------------------

const nf = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });
export const fmtGoalNum = (v: number) => nf.format(v);

/** "31. 3." (this year) or "31. 3. 2028". */
export function fmtDue(due: string, today?: string) {
  const [y, m, d] = due.split("-").map(Number);
  return today && today.slice(0, 4) === due.slice(0, 4) ? `${d}. ${m}.` : `${d}. ${m}. ${y}`;
}

/** The target in a few words: "1RM 100 kg", "5×3×85 kg @RPE ≤ 8", "7 op. s 20 kg", "pas max 90 cm". */
export function targetLabel(goal: GoalSpec): string {
  switch (goal.type) {
    case "e1rm":
      return `1RM ${fmtGoalNum(goal.target.kg)} kg`;
    case "sets_reps_weight": {
      const t = goal.target;
      const base = t.kg > 0 ? `${t.sets}×${t.reps}×${fmtGoalNum(t.kg)} kg` : `${t.sets}×${t.reps}`;
      return t.rpe_max !== undefined ? `${base} @RPE ≤ ${fmtGoalNum(t.rpe_max)}` : base;
    }
    case "reps":
      return goal.target.kg ? `${goal.target.reps} op. s ${fmtGoalNum(goal.target.kg)} kg` : `${goal.target.reps} op.`;
    case "body_weight":
      return `${goal.target.direction === "up" ? "nabrat na" : "zhubnout na"} ${fmtGoalNum(goal.target.kg)} kg`;
    case "waist_cm":
      return `pas max ${fmtGoalNum(goal.target.max_cm)} cm`;
    case "workouts_count": {
      const n = goal.target.count;
      return `${n} ${n === 1 ? "trénink" : n < 5 ? "tréninky" : "tréninků"}`;
    }
    case "manual":
      return "";
  }
}

/** Short tag for workout mode: "Cíl: 5×3×85 kg do 31. 3." */
export function goalTag(goal: Goal, today: string) {
  const target = targetLabel(goal) || goal.title;
  return `Cíl: ${target}${goal.due ? ` do ${fmtDue(goal.due, today)}` : ""}`;
}

/** A suggested title for a new goal. */
export function suggestTitle(goal: GoalSpec, exerciseName?: string) {
  const target = targetLabel(goal);
  if (goal.type === "body_weight") return `Váha ${fmtGoalNum(goal.target.kg)} kg`;
  if (goal.type === "waist_cm") return `Pas do ${fmtGoalNum(goal.target.max_cm)} cm`;
  if (goal.type === "workouts_count") return target.charAt(0).toUpperCase() + target.slice(1);
  if (goal.type === "e1rm") return exerciseName ? `${exerciseName} ${fmtGoalNum(goal.target.kg)} kg` : target;
  return exerciseName ? `${exerciseName} ${target}` : target;
}
