"use client";

import { useMemo, useState, useTransition } from "react";
import { ChevronRight, Minus, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ExerciseFields, emptyDraft, type ExerciseDraft } from "@/components/exercise-fields";
import { createExercise } from "@/app/(app)/cviky/actions";
import { EQUIPMENT, MUSCLE_GROUPS, searchCatalog, type CatalogExercise } from "@/lib/exercises/catalog";
import type { PlannedExercise } from "@/lib/schemas/plan";
import type { SessionExercise } from "@/lib/workout/types";
import { fmtNum, parseNum } from "./format";
import { Sheet } from "./sheet";

export type Replacement = { exercise: CatalogExercise; plan: PlannedExercise };

/**
 * Do another exercise instead: pick it from the catalog (or add a new one), set the
 * planned sets × reps (× kg), and the real sets are logged against that plan.
 */
export function ReplaceSheet({
  exercise,
  catalog,
  hasLoggedSets,
  onSave,
  onRevert,
  onCatalogAdd,
  onClose,
}: {
  exercise: SessionExercise;
  catalog: CatalogExercise[];
  /** Sets already logged on this exercise: it can't be replaced (or reverted) without deleting them. */
  hasLoggedSets: boolean;
  onSave: (replacement: Replacement) => void;
  onRevert: () => void;
  onCatalogAdd: (exercise: CatalogExercise) => void;
  onClose: () => void;
}) {
  const original = exercise.original;
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CatalogExercise | null>(null);
  const [adding, setAdding] = useState<ExerciseDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Planned values, prefilled from the original exercise.
  const working = original.type === "strength" ? original.sets.filter((s) => s.kind === "working") : [];
  const [setCount, setSetCount] = useState(Math.max(1, working.length || (original.type === "strength" ? original.sets.length : 3)));
  const [reps, setReps] = useState(String(working[0]?.reps ?? 10));
  const [weight, setWeight] = useState("");
  const [minutes, setMinutes] = useState(original.type === "cardio" ? fmtNum(original.duration_min) : "");

  const options = useMemo(
    () =>
      searchCatalog(
        catalog.filter((e) => !e.archived && e.type === original.type && e.id !== exercise.exercise?.id),
        query,
      ),
    [catalog, original.type, exercise.exercise?.id, query],
  );

  function addToCatalog() {
    if (!adding) return;
    setError(null);
    startTransition(async () => {
      const result = await createExercise(adding);
      if (!result.ok) return setError(result.error);
      onCatalogAdd(result.value);
      setSelected(result.value);
      setAdding(null);
    });
  }

  function save() {
    if (!selected) return;
    if (original.type === "cardio") {
      const duration = parseNum(minutes);
      if (duration === null || Number.isNaN(duration) || duration < 1 || duration > 300) {
        return setError("Zadej délku v minutách (1–300).");
      }
      return onSave({
        exercise: selected,
        plan: { type: "cardio", exercise_id: selected.code, name: selected.name, duration_min: duration },
      });
    }
    const r = parseNum(reps);
    const kg = parseNum(weight);
    if (r === null || Number.isNaN(r) || !Number.isInteger(r) || r < 1 || r > 100) {
      return setError("Zadej počet opakování (1–100).");
    }
    if (kg !== null && (Number.isNaN(kg) || kg < 0 || kg > 500)) return setError("Váha musí být od 0 do 500 kg.");
    onSave({
      exercise: selected,
      plan: {
        type: "strength",
        exercise_id: selected.code,
        name: selected.name,
        ...(original.rest_s !== undefined ? { rest_s: original.rest_s } : {}),
        ...(original.group ? { group: original.group } : {}),
        sets: Array.from({ length: setCount }, () => ({ kind: "working" as const, reps: r, weight_kg: kg })),
      },
    });
  }

  return (
    <Sheet title="Nahradit cvik" onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        Místo „{original.name}“ uděláš jiný cvik. Trenér v protokolu uvidí, co jsi dělal místo plánu.
      </p>

      {hasLoggedSets ? (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
          U cviku už máš zapsané série. Nejdřív je smaž (klepni na sérii → Smazat), pak ho můžeš nahradit.
        </p>
      ) : adding ? (
        <>
          <h3 className="font-heading text-base font-bold">Nový cvik do číselníku</h3>
          <ExerciseFields value={adding} onChange={setAdding} typeLocked />
          <div className="flex gap-2">
            <Button variant="secondary" className="h-12 flex-1 rounded-2xl" onClick={() => setAdding(null)}>
              Zpět
            </Button>
            <Button
              className="h-12 flex-1 rounded-2xl font-bold"
              disabled={!adding.name.trim() || pending}
              onClick={addToCatalog}
            >
              Přidat
            </Button>
          </div>
        </>
      ) : !selected ? (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Hledat cvik…"
              className="h-12 rounded-xl pl-10"
              autoFocus
            />
          </div>
          <ul className="flex max-h-[42dvh] flex-col gap-1 overflow-y-auto">
            {options.slice(0, 60).map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => setSelected(e)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-secondary px-3 py-2 text-left"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{e.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {MUSCLE_GROUPS[e.muscleGroup]} · {EQUIPMENT[e.equipment]}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
            {!options.length ? <li className="px-1 text-sm text-muted-foreground">Nic nenalezeno.</li> : null}
          </ul>
          <Button
            variant="secondary"
            className="h-12 rounded-2xl"
            onClick={() => setAdding(emptyDraft(original.type, query.trim()))}
          >
            <Plus aria-hidden="true" />
            {query.trim() ? `Přidat „${query.trim()}“ do číselníku` : "Přidat nový cvik do číselníku"}
          </Button>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-secondary px-4 py-3">
            <span className="flex min-w-0 flex-col">
              <span className="text-xs text-muted-foreground">Náhrada</span>
              <span className="truncate font-semibold">{selected.name}</span>
            </span>
            <Button variant="ghost" className="h-11 rounded-xl" onClick={() => setSelected(null)}>
              Změnit
            </Button>
          </div>

          {original.type === "strength" ? (
            <div className="grid grid-cols-3 gap-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">Série</span>
                <div className="flex h-12 items-center justify-between rounded-xl border border-input bg-input/30">
                  <button
                    type="button"
                    className="flex size-11 items-center justify-center"
                    onClick={() => setSetCount((n) => Math.max(1, n - 1))}
                    aria-label="Méně sérií"
                  >
                    <Minus className="size-4" aria-hidden="true" />
                  </button>
                  <span className="font-heading text-lg font-bold tabular-nums">{setCount}</span>
                  <button
                    type="button"
                    className="flex size-11 items-center justify-center"
                    onClick={() => setSetCount((n) => Math.min(20, n + 1))}
                    aria-label="Více sérií"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">Opakování</span>
                <Input
                  value={reps}
                  onChange={(e) => setReps(e.target.value)}
                  inputMode="numeric"
                  className="h-12 rounded-xl text-center text-lg font-bold"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold">Kg</span>
                <Input
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  inputMode="decimal"
                  placeholder="vl. váha"
                  className="h-12 rounded-xl text-center text-lg font-bold"
                />
              </label>
            </div>
          ) : (
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Minut</span>
              <Input
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                inputMode="decimal"
                className="h-12 rounded-xl text-lg font-bold"
              />
            </label>
          )}
          <p className="text-xs text-muted-foreground">
            Tohle je plán náhrady. Skutečná opakování a kg pak zapíšeš u každé série jako obvykle.
          </p>
          <Button className="h-12 rounded-2xl font-bold" onClick={save}>
            Nahradit
          </Button>
        </>
      )}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {exercise.replacedWith && !hasLoggedSets && !adding ? (
        <Button variant="ghost" className="h-11 rounded-2xl text-muted-foreground" onClick={onRevert}>
          Zpět na původní plán ({original.name})
        </Button>
      ) : null}
    </Sheet>
  );
}
