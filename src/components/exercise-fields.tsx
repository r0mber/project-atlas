"use client";

import { Input } from "@/components/ui/input";
import { EQUIPMENT, EXERCISE_TYPES, MUSCLE_GROUPS, type Equipment, type ExerciseType, type MuscleGroup } from "@/lib/exercises/catalog";

export type ExerciseDraft = { name: string; type: ExerciseType; muscleGroup: MuscleGroup; equipment: Equipment };

export const emptyDraft = (type: ExerciseType = "strength", name = ""): ExerciseDraft => ({
  name,
  type,
  muscleGroup: type === "cardio" ? "cardio" : "chest",
  equipment: type === "cardio" ? "cardio_machine" : "dumbbell",
});

const selectClass =
  "h-12 w-full rounded-xl border border-input bg-input/30 px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** Name, type, muscle group and equipment of a catalog exercise. */
export function ExerciseFields({
  value,
  onChange,
  typeLocked,
}: {
  value: ExerciseDraft;
  onChange: (next: ExerciseDraft) => void;
  /** Type can't change (editing, or a replacement must keep the type). */
  typeLocked?: boolean;
}) {
  const groups = (Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).filter((g) =>
    value.type === "cardio" ? g === "cardio" : g !== "cardio",
  );
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Název</span>
        <Input
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
          maxLength={120}
          placeholder="např. Leg press jednonož"
          className="h-12 rounded-xl"
        />
      </label>
      {!typeLocked ? (
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Typ</span>
          <select
            value={value.type}
            onChange={(e) => onChange({ ...emptyDraft(e.target.value as ExerciseType, value.name) })}
            className={selectClass}
          >
            {(Object.keys(EXERCISE_TYPES) as ExerciseType[]).map((t) => (
              <option key={t} value={t}>
                {EXERCISE_TYPES[t]}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        {value.type === "strength" ? (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Partie</span>
            <select
              value={value.muscleGroup}
              onChange={(e) => onChange({ ...value, muscleGroup: e.target.value as MuscleGroup })}
              className={selectClass}
            >
              {groups.map((g) => (
                <option key={g} value={g}>
                  {MUSCLE_GROUPS[g]}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Vybavení</span>
          <select
            value={value.equipment}
            onChange={(e) => onChange({ ...value, equipment: e.target.value as Equipment })}
            className={selectClass}
          >
            {(Object.keys(EQUIPMENT) as Equipment[]).map((k) => (
              <option key={k} value={k}>
                {EQUIPMENT[k]}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
