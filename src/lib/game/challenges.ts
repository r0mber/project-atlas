import type { Challenge } from "@/lib/schemas/plan";
import { isFinished, setsOf } from "@/lib/workout/logic";
import type { SessionExercise, SessionSet } from "@/lib/workout/types";

/** Shared between server (summary, protocol, game) and client (workout mode). */

/** Element id of an exercise on the workout summary (links from challenges). */
export const exerciseAnchor = (exerciseId: string) => `cvik-${exerciseId}`;

export type ChallengeResult = "completed" | "failed" | "void" | "not_reached" | "pending";

export type ChallengeOutcome = {
  exerciseId: string;
  exerciseName: string;
  challenge: Challenge;
  result: ChallengeResult;
  /** What was measured, for the protocol ("reps": [10, 10, 8] …). */
  value: Record<string, unknown>;
  xp: number;
};

/** Work sets of an exercise that were done (no warm-ups, no skipped sets), in order. */
function workSets(ex: SessionExercise, sets: SessionSet[]) {
  return setsOf(sets, ex.id)
    .filter((s) => !s.skipped && s.kind !== "warmup")
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt));
}

/** The challenge should be shown now: reached the exercise, or done enough work sets. */
export function challengeDue(ex: SessionExercise, sets: SessionSet[]) {
  const c = ex.challenge;
  if (!c || ex.replacedWith || ex.skipped) return false;
  if (c.reveal === "start") return true;
  return workSets(ex, sets).length >= c.reveal.after_set;
}

/**
 * Evaluates a challenge from the logged data.
 * `final`: the workout is over (anything not reached is final too).
 * `restsS`: rest after each set id (restTimeline), for rest_max_s.
 */
export function evaluateChallenge(
  ex: SessionExercise,
  sets: SessionSet[],
  opts: { final: boolean; restsS?: Map<string, number | null> },
): ChallengeOutcome | null {
  const c = ex.challenge;
  if (!c) return null;
  const out = (result: ChallengeResult, value: Record<string, unknown> = {}): ChallengeOutcome => ({
    exerciseId: ex.id,
    exerciseName: ex.original.name,
    challenge: c,
    result,
    value,
    xp: result === "completed" ? c.xp : 0,
  });

  // Replaced: nobody's fault, the challenge no longer applies.
  if (ex.replacedWith) return out("void");
  if (ex.skipped) return out(opts.final ? "not_reached" : "pending");

  const done = workSets(ex, sets);
  const finished = opts.final || isFinished(ex, sets);
  const g = c.goal;
  const reps = done.map((s) => s.reps ?? 0);

  // pass: met now; final: decided even if the exercise goes on; existential goals complete early.
  let pass = false;
  let early = false;
  let value: Record<string, unknown> = { reps };
  switch (g.type) {
    case "set_reps": {
      const set = g.set === "last" ? (finished ? done.at(-1) : undefined) : done[g.set - 1];
      pass = !!set && (set.reps ?? 0) >= g.reps_gte && (set.weightKg ?? 0) >= (g.weight_kg_gte ?? 0);
      early = g.set !== "last";
      value = set ? { reps: set.reps, weight_kg: set.weightKg } : {};
      if (g.set !== "last" && set && !pass) return out(finished || done.length >= g.set ? "failed" : "pending", value);
      break;
    }
    case "all_sets": {
      const missing = setsOf(sets, ex.id).some((s) => s.skipped && s.kind !== "warmup");
      pass =
        done.length > 0 &&
        !missing &&
        done.every(
          (s) =>
            (s.reps ?? 0) >= (g.reps_gte ?? 0) &&
            (s.weightKg ?? 0) >= (g.weight_kg_gte ?? 0) &&
            (!g.no_issues || s.issues.length === 0),
        );
      value = { reps, weight_kg: done.map((s) => s.weightKg) };
      // One failing set decides it.
      if (!pass && done.length > 0 && !missing && !finished) return out("pending", value);
      break;
    }
    case "total_reps": {
      const total = reps.reduce((a, b) => a + b, 0);
      pass = total >= g.gte;
      early = true;
      value = { total_reps: total };
      break;
    }
    case "hold_s": {
      const best = Math.max(0, ...done.map((s) => s.durationS ?? 0));
      pass = best >= g.gte;
      early = true;
      value = { best_s: best };
      break;
    }
    case "rest_max_s": {
      // Rests after each work set except the last one of the exercise.
      const rests = done.slice(0, -1).map((s) => opts.restsS?.get(s.id) ?? null);
      const known = rests.filter((r): r is number => r !== null);
      pass = done.length > 1 && known.every((r) => r <= g.lte);
      value = { rests_s: rests };
      break;
    }
    case "rpe_max": {
      pass = done.length > 0 && done.every((s) => s.rpe !== null && s.rpe <= g.lte);
      value = { rpe: done.map((s) => s.rpe) };
      break;
    }
    case "rpe_reps": {
      pass = done.some((s) => (s.reps ?? 0) >= g.reps_gte && s.rpe !== null && s.rpe <= g.rpe_lte);
      early = true;
      value = { reps, rpe: done.map((s) => s.rpe) };
      break;
    }
    case "cardio": {
      const r = ex.cardio;
      pass =
        !!r.doneAt &&
        (r.durationMin ?? 0) >= (g.duration_min_gte ?? 0) &&
        (r.distanceKm ?? 0) >= (g.distance_km_gte ?? 0);
      value = { duration_min: r.durationMin, distance_km: r.distanceKm };
      break;
    }
    case "manual": {
      if (ex.challengeManual === true) return out("completed", { confirmed: true });
      if (ex.challengeManual === false) return out("failed", { confirmed: false });
      return out(opts.final ? "not_reached" : "pending");
    }
  }

  if (pass && (early || finished)) return out("completed", value);
  if (!finished) return out("pending", value);
  return out(done.length || ex.cardio.doneAt ? "failed" : "not_reached", value);
}

export const CHALLENGE_RESULT_LABEL: Record<ChallengeResult, string> = {
  completed: "splněno",
  failed: "nesplněno",
  void: "zrušeno (cvik nahrazen)",
  not_reached: "nedošlo na ni",
  pending: "probíhá",
};
