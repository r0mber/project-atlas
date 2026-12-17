import { z } from "zod";
import { exerciseCodeSchema } from "@/lib/schemas/plan";
import { MUSCLE_GROUPS } from "@/lib/exercises/catalog";

/**
 * Badge catalog (atlas.badges/v1). The coach writes the catalog; Atlas only evaluates the
 * conditions from the workout data. Conditions are a fixed set of types, so every badge
 * can be decided exactly. Spec: docs/features/19-gamifikace.md.
 */
export const BADGES_SCHEMA_ID = "atlas.badges/v1";

const group = z.enum(Object.keys(MUSCLE_GROUPS) as [keyof typeof MUSCLE_GROUPS, ...(keyof typeof MUSCLE_GROUPS)[]]);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { message: "Čas ve tvaru HH:MM." });
const pos = z.number().min(0);

const leafRules = [
  z.object({ type: z.literal("workouts_total"), gte: z.number().int().min(1) }).strict(),
  z.object({ type: z.literal("streak_weeks"), gte: z.number().int().min(1) }).strict(),
  z.object({ type: z.literal("level"), gte: z.number().int().min(1) }).strict(),
  z.object({ type: z.literal("e1rm"), exercise_id: exerciseCodeSchema, gte: pos }).strict(),
  z.object({ type: z.literal("e1rm_bw"), exercise_id: exerciseCodeSchema, gte: pos }).strict(),
  z.object({ type: z.literal("e1rm_sum"), exercise_ids: z.array(exerciseCodeSchema).min(2).max(10), gte: pos }).strict(),
  z
    .object({ type: z.literal("weight"), exercise_id: exerciseCodeSchema, gte: pos, reps_gte: z.number().int().min(1).default(1) })
    .strict(),
  z
    .object({ type: z.literal("reps"), exercise_id: exerciseCodeSchema, gte: z.number().int().min(1), weight_kg_gte: pos.optional() })
    .strict(),
  z.object({ type: z.literal("hold_s"), exercise_id: exerciseCodeSchema, gte: z.number().int().min(1) }).strict(),
  z.object({ type: z.literal("group_sets_total"), group, gte: z.number().int().min(1) }).strict(),
  z.object({ type: z.literal("group_level"), group, gte: z.number().int().min(1) }).strict(),
  z.object({ type: z.literal("tonnage_total"), gte: pos, group: group.optional() }).strict(),
  z.object({ type: z.literal("records_total"), gte: z.number().int().min(1) }).strict(),
  z.object({ type: z.literal("adherence_streak"), gte: z.number().int().min(1) }).strict(),
  z.object({ type: z.literal("challenges_completed"), gte: z.number().int().min(1) }).strict(),
  z.object({ type: z.literal("cardio_minutes_total"), gte: pos }).strict(),
  z.object({ type: z.literal("clean_sets_total"), gte: z.number().int().min(1) }).strict(),
  z.object({ type: z.literal("comeback"), days_gte: z.number().int().min(2) }).strict(),
  z
    .object({ type: z.literal("workout_time"), before: hhmm.optional(), after: hhmm.optional(), count: z.number().int().min(1) })
    .strict()
    .refine((r) => r.before || r.after, { message: "workout_time potřebuje „before“ nebo „after“." }),
] as const;

type Leaf = z.infer<(typeof leafRules)[number]>;
export type BadgeRule = Leaf | { type: "all" | "any"; rules: BadgeRule[] };

export const badgeRuleSchema: z.ZodType<BadgeRule> = z.lazy(() =>
  z.union([
    ...leafRules,
    z.object({ type: z.enum(["all", "any"]), rules: z.array(badgeRuleSchema).min(1).max(10) }).strict(),
  ]),
) as z.ZodType<BadgeRule>;

export const badgeSchema = z
  .object({
    code: exerciseCodeSchema,
    name: z.string().trim().min(1).max(60),
    description: z.string().trim().min(1).max(200),
    icon: z.string().trim().max(40).default("award"),
    tier: z.enum(["bronze", "silver", "gold"]),
    xp: z.number().int().min(0).max(200),
    hidden: z.boolean().default(false),
    active: z.boolean().default(true),
    rule: badgeRuleSchema,
  })
  .strict();

export const badgeCatalogSchema = z
  .object({
    schema: z.literal(BADGES_SCHEMA_ID),
    badges: z.array(badgeSchema).min(1).max(200),
  })
  .strict();

export type Badge = z.infer<typeof badgeSchema>;
export type BadgeTier = Badge["tier"];

export const TIER_LABEL: Record<BadgeTier, string> = { bronze: "bronz", silver: "stříbro", gold: "zlato" };

/** Cumulative numbers after a workout, which badge rules are checked against. */
export type Metrics = {
  workoutsTotal: number;
  bestStreak: number;
  level: number;
  e1rm: Map<string, number>;
  /** Heaviest weight per exercise for at least n reps: list of [reps, kg]. */
  lifts: Map<string, [number, number][]>;
  maxHold: Map<string, number>;
  groupSets: Map<string, number>;
  tonnage: number;
  groupTonnage: Map<string, number>;
  recordsTotal: number;
  /** Longest run of workouts at 100 % of the plan. */
  bestAdherenceRun: number;
  challengesCompleted: number;
  cardioMinutes: number;
  cleanSets: number;
  /** Longest gap in days before a workout. */
  longestGap: number;
  /** Start times "HH:MM" (Prague) of all workouts. */
  startTimes: string[];
  bodyWeightKg: number | null;
};

/** Current value and the goal of a rule, for progress bars (null when it can't be shown as one number). */
export function ruleProgress(rule: BadgeRule, m: Metrics): { value: number; goal: number } | null {
  switch (rule.type) {
    case "workouts_total":
      return { value: m.workoutsTotal, goal: rule.gte };
    case "streak_weeks":
      return { value: m.bestStreak, goal: rule.gte };
    case "level":
      return { value: m.level, goal: rule.gte };
    case "e1rm":
      return { value: Math.round(m.e1rm.get(rule.exercise_id) ?? 0), goal: rule.gte };
    case "e1rm_bw": {
      const e = m.e1rm.get(rule.exercise_id) ?? 0;
      return m.bodyWeightKg ? { value: Math.round((e / m.bodyWeightKg) * 100) / 100, goal: rule.gte } : null;
    }
    case "e1rm_sum":
      return { value: Math.round(rule.exercise_ids.reduce((s, c) => s + (m.e1rm.get(c) ?? 0), 0)), goal: rule.gte };
    case "weight": {
      const best = Math.max(0, ...(m.lifts.get(rule.exercise_id) ?? []).filter(([r]) => r >= rule.reps_gte).map(([, kg]) => kg));
      return { value: best, goal: rule.gte };
    }
    case "reps": {
      const best = Math.max(
        0,
        ...(m.lifts.get(rule.exercise_id) ?? []).filter(([, kg]) => kg >= (rule.weight_kg_gte ?? 0)).map(([r]) => r),
      );
      return { value: best, goal: rule.gte };
    }
    case "hold_s":
      return { value: m.maxHold.get(rule.exercise_id) ?? 0, goal: rule.gte };
    case "group_sets_total":
      return { value: Math.floor(m.groupSets.get(rule.group) ?? 0), goal: rule.gte };
    case "group_level":
      return { value: Math.floor(Math.sqrt((m.groupSets.get(rule.group) ?? 0) / 10)), goal: rule.gte };
    case "tonnage_total":
      return { value: Math.round(rule.group ? (m.groupTonnage.get(rule.group) ?? 0) : m.tonnage), goal: rule.gte };
    case "records_total":
      return { value: m.recordsTotal, goal: rule.gte };
    case "adherence_streak":
      return { value: m.bestAdherenceRun, goal: rule.gte };
    case "challenges_completed":
      return { value: m.challengesCompleted, goal: rule.gte };
    case "cardio_minutes_total":
      return { value: Math.round(m.cardioMinutes), goal: rule.gte };
    case "clean_sets_total":
      return { value: m.cleanSets, goal: rule.gte };
    case "comeback":
      return { value: m.longestGap, goal: rule.days_gte };
    case "workout_time": {
      const n = m.startTimes.filter((t) => (!rule.before || t < rule.before) && (!rule.after || t >= rule.after)).length;
      return { value: n, goal: rule.count };
    }
    case "all":
    case "any":
      return null;
  }
}

export function ruleMet(rule: BadgeRule, m: Metrics): boolean {
  if (rule.type === "all") return rule.rules.every((r) => ruleMet(r, m));
  if (rule.type === "any") return rule.rules.some((r) => ruleMet(r, m));
  const p = ruleProgress(rule, m);
  return !!p && p.value >= p.goal;
}

/** Overall progress 0–1 of a badge (all = the weakest part, any = the strongest). */
export function ruleShare(rule: BadgeRule, m: Metrics): number {
  if (rule.type === "all") return Math.min(...rule.rules.map((r) => ruleShare(r, m)));
  if (rule.type === "any") return Math.max(...rule.rules.map((r) => ruleShare(r, m)));
  const p = ruleProgress(rule, m);
  if (!p || p.goal <= 0) return 0;
  return Math.max(0, Math.min(1, p.value / p.goal));
}

/** Parses a catalog (JSON text or object) into readable Czech errors. */
export function parseBadgeCatalog(raw: unknown): { ok: true; badges: Badge[] } | { ok: false; errors: string[] } {
  let data = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/, "$1"));
    } catch {
      return { ok: false, errors: ["Tohle není platný JSON."] };
    }
  }
  const r = badgeCatalogSchema.safeParse(data);
  if (!r.success) {
    return { ok: false, errors: r.error.issues.slice(0, 8).map((i) => `${i.path.join(" › ") || "katalog"}: ${i.message}`) };
  }
  const codes = new Set<string>();
  for (const b of r.data.badges) {
    if (codes.has(b.code)) return { ok: false, errors: [`Kód odznaku ${b.code} je v katalogu dvakrát.`] };
    codes.add(b.code);
  }
  return { ok: true, badges: r.data.badges };
}
