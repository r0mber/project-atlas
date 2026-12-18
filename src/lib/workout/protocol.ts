import { PROTOCOL_SCHEMA_ID, type Protocol } from "@/lib/schemas/protocol";
import { exerciseStatus, plannedSet, restAfter, restSummary, restTimeline, setsOf } from "./logic";
import type { RecordKind } from "./records";
import { evaluateChallenge } from "@/lib/game/challenges";
import type { WorkoutSession } from "./types";

const optional = (value: string | null | undefined) => (value ? value : undefined);

/** Calendar date (YYYY-MM-DD) in Prague time. */
function pragueDate(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(new Date(iso));
}

/**
 * Builds the protocol (atlas.protocol/v1) from a finished session.
 * Rest times come from completion times of sets, see `restTimeline`.
 * `records`: personal records per set id (see sessionRecords), when known.
 */
export function buildProtocol(
  session: WorkoutSession,
  daysSinceLast: number | null,
  records?: Map<string, RecordKind[]>,
  game?: Protocol["game"],
  readiness?: Protocol["readiness"],
): Protocol {
  const finishedAt = session.finishedAt ?? new Date().toISOString();
  const durationMin = Math.max(0, Math.round((Date.parse(finishedAt) - Date.parse(session.startedAt)) / 60000));
  const rests = restTimeline(session.exercises, session.sets);
  const restsS = new Map([...rests].map(([id, r]) => [id, r.restS]));

  return {
    schema: PROTOCOL_SCHEMA_ID,
    workout_title: session.title,
    date: pragueDate(session.startedAt),
    started_at: session.startedAt,
    finished_at: finishedAt,
    duration_min: durationMin,
    days_since_last: daysSinceLast,
    checkin: {
      sleep: session.checkin.sleep,
      energy: session.checkin.energy,
      soreness: session.checkin.soreness,
      pain: optional(session.checkin.pain),
      note: optional(session.checkin.note),
      body_weight_kg: session.checkin.body_weight_kg,
    },
    readiness,
    exercises: session.exercises.map((ex) => {
      const status = exerciseStatus(ex, session.sets);
      const common = {
        name: ex.original.name,
        exercise_id: ex.exercise?.code,
        status,
        added: ex.added ? (true as const) : undefined,
        superset: ex.group ?? undefined,
        replaced_with: optional(ex.replacedWith),
        replaced_with_id: ex.replacedWith ? ex.replacedExercise?.code : undefined,
        skip_reason: ex.skipped ? (ex.skipReason ?? undefined) : undefined,
        skip_note: ex.skipped ? optional(ex.skipNote) : undefined,
        pain: optional(ex.pain),
        notes: optional(ex.notes),
        challenge: challengeOf(ex),
      };
      if (ex.plan.type === "cardio") {
        return {
          type: "cardio" as const,
          ...common,
          duration_min: ex.cardio.durationMin,
          distance_km: ex.cardio.distanceKm,
          avg_hr: ex.cardio.avgHr,
          max_hr: ex.cardio.maxHr,
          rest_s: ex.cardio.doneAt ? (rests.get(ex.id)?.restS ?? null) : undefined,
        };
      }
      return {
        type: "strength" as const,
        ...common,
        adjusted_sets: !ex.replacedWith && ex.adjusted?.type === "strength" ? ex.adjusted.sets : undefined,
        sets: setsOf(session.sets, ex.id).map((set) => ({
          kind: set.kind,
          // What the trainer planned (the replacement's plan when replaced), never my own adjustment.
          planned: trainerSet(ex, set.plannedIndex),
          reps: set.reps,
          duration_s: set.durationS ?? undefined,
          weight_kg: set.weightKg,
          rpe: set.rpe,
          rest_s: set.skipped ? null : (rests.get(set.id)?.restS ?? null),
          rest_planned_s: set.skipped ? undefined : restAfter(ex, set.plannedIndex),
          note: optional(set.note),
          skipped: set.skipped ? (true as const) : undefined,
          skip_reason: set.skipped ? (set.skipReason ?? undefined) : undefined,
          issues: !set.skipped && set.issues.length ? set.issues : undefined,
          records: records?.get(set.id),
        })),
      };
    }),
    rest_summary: restSummary(rests),
    session_rpe: session.sessionRpe,
    session_load: session.sessionRpe !== null ? Math.round(session.sessionRpe * durationMin) : null,
    notes: optional(session.notes),
    game,
  };

  function challengeOf(ex: WorkoutSession["exercises"][number]) {
    const o = evaluateChallenge(ex, session.sets, { final: session.status !== "in_progress", restsS });
    if (!o || o.result === "pending") return undefined;
    return {
      id: o.challenge.id,
      title: o.challenge.title,
      xp: o.challenge.xp,
      result: o.result,
      value: Object.keys(o.value).length ? o.value : undefined,
      revealed_at: ex.challengeRevealedAt,
      xp_awarded: o.xp,
    };
  }
}

/** Planned set as the trainer planned it (or as the replacement was planned in the gym). */
function trainerSet(ex: WorkoutSession["exercises"][number], index: number | null) {
  if (ex.replacedWith || !ex.adjusted) return plannedSet(ex, index);
  if (ex.original.type !== "strength" || index === null) return null;
  return ex.original.sets[index] ?? null;
}
