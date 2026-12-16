import { PROTOCOL_SCHEMA_ID, type Protocol } from "@/lib/schemas/protocol";
import { actualRestAfter, exerciseStatus, plannedSet, setsOf } from "./logic";
import type { WorkoutSession } from "./types";

const optional = (value: string | null | undefined) => (value ? value : undefined);

/** Calendar date (YYYY-MM-DD) in Prague time. */
function pragueDate(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(new Date(iso));
}

/**
 * Builds the protocol (atlas.protocol/v1) from a finished session.
 * The export screen comes in a later feature; this keeps the data model honest.
 */
export function buildProtocol(session: WorkoutSession, daysSinceLast: number | null): Protocol {
  const finishedAt = session.finishedAt ?? new Date().toISOString();
  const durationMin = Math.max(0, Math.round((Date.parse(finishedAt) - Date.parse(session.startedAt)) / 60000));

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
    },
    exercises: session.exercises.map((ex) => {
      const status = exerciseStatus(ex, session.sets);
      const common = {
        name: ex.plan.name,
        status,
        replaced_with: optional(ex.replacedWith),
        notes: optional(ex.notes),
      };
      if (ex.plan.type === "cardio") {
        return {
          type: "cardio" as const,
          ...common,
          duration_min: ex.cardio.durationMin,
          distance_km: ex.cardio.distanceKm,
          avg_hr: ex.cardio.avgHr,
          max_hr: ex.cardio.maxHr,
        };
      }
      return {
        type: "strength" as const,
        ...common,
        sets: setsOf(session.sets, ex.id).map((set) => ({
          kind: set.kind,
          planned: plannedSet(ex, set.plannedIndex),
          reps: set.reps,
          duration_s: set.durationS ?? undefined,
          weight_kg: set.weightKg,
          rpe: set.rpe,
          rest_s: actualRestAfter(session.sets, set.id),
          note: optional(set.note),
        })),
      };
    }),
    session_rpe: session.sessionRpe,
    notes: optional(session.notes),
  };
}
