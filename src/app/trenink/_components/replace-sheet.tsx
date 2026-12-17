"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import { ChevronRight, Minus, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ExerciseFields, emptyDraft, type ExerciseDraft } from "@/components/exercise-fields";
import { createExercise } from "@/app/(app)/cviky/actions";
import {
  EQUIPMENT,
  MUSCLE_GROUPS,
  searchCatalog,
  type CatalogExercise,
  type MuscleGroup,
} from "@/lib/exercises/catalog";
import type { PlannedExercise } from "@/lib/schemas/plan";
import type { SessionExercise } from "@/lib/workout/types";
import { fmtNum, parseNum } from "./format";
import { Sheet } from "./sheet";

export type Replacement = { exercise: CatalogExercise; plan: PlannedExercise };

/**
 * Do another exercise instead (or, with `exercise` null, add one that is not in the plan):
 * pick it from the catalog (or add a new one), set the planned sets × reps or seconds (× kg),
 * and the real sets are logged against that plan.
 */
export function ReplaceSheet({
  exercise,
  catalog,
  hasLoggedSets,
  onSave,
  onRevert,
  onRemove,
  onCatalogAdd,
  onClose,
}: {
  /** Exercise to replace; null = add a new exercise to the workout. */
  exercise: SessionExercise | null;
  catalog: CatalogExercise[];
  /** Sets already logged on this exercise: it can't be replaced (or reverted) without deleting them. */
  hasLoggedSets: boolean;
  onSave: (replacement: Replacement) => void;
  onRevert?: () => void;
  /** Exercise added in the gym: take it out of the workout again. */
  onRemove?: () => void;
  onCatalogAdd: (exercise: CatalogExercise) => void;
  onClose: () => void;
}) {
  const original = exercise?.original ?? null;
  const addMode = !exercise;
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CatalogExercise | null>(null);
  const [adding, setAdding] = useState<ExerciseDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Planned values, prefilled from the original exercise.
  const working = original?.type === "strength" ? original.sets.filter((s) => s.kind === "working") : [];
  const [setCount, setSetCount] = useState(
    Math.max(1, working.length || (original?.type === "strength" ? original.sets.length : 3)),
  );
  const [timed, setTimed] = useState(working[0]?.duration_s !== undefined);
  const [reps, setReps] = useState(String(working[0]?.duration_s ?? working[0]?.reps ?? 10));
  const [weight, setWeight] = useState("");
  const [minutes, setMinutes] = useState(original?.type === "cardio" ? fmtNum(original.duration_min) : "10");
  // Replacing keeps the type; a new exercise has the type of the picked one.
  const type = original?.type ?? selected?.type ?? "strength";
  const excludeId = exercise?.exercise?.id;

  const options = useMemo(
    () =>
      searchCatalog(
        catalog.filter((e) => !e.archived && (!original || e.type === original.type) && e.id !== excludeId),
        query,
      ),
    [catalog, original, excludeId, query],
  );
  // Same muscle group as the exercise being replaced: recommended on top.
  const group = catalog.find((e) => e.id === excludeId)?.muscleGroup;
  const [groupFilter, setGroupFilter] = useState<MuscleGroup | null>(null);
  const searching = query.trim() !== "";
  // Muscle groups that have something to pick, in the catalog's order (recommended first).
  const groups = useMemo(() => {
    const present = new Set(options.map((e) => e.muscleGroup));
    const ordered = (Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).filter((g) => present.has(g));
    return group && present.has(group) ? [group, ...ordered.filter((g) => g !== group)] : ordered;
  }, [options, group]);
  const filter = groupFilter && groups.includes(groupFilter) ? groupFilter : null;
  const byName = (a: CatalogExercise, b: CatalogExercise) => a.name.localeCompare(b.name, "cs");
  // Browsing (no search, no chip): one section per muscle group. Searching: one flat list.
  const sections: { key: string; label: string; items: CatalogExercise[]; recommended?: boolean }[] = searching
    ? [
        {
          key: "search",
          label: "",
          items: (filter ? options.filter((e) => e.muscleGroup === filter) : options)
            .slice()
            .sort((a, b) => Number(b.muscleGroup === group) - Number(a.muscleGroup === group))
            .slice(0, 60),
        },
      ]
    : (filter ? [filter] : groups).map((g) => ({
        key: g,
        label: g === group && !filter ? `Doporučené · ${MUSCLE_GROUPS[g]}` : MUSCLE_GROUPS[g],
        items: options.filter((e) => e.muscleGroup === g).sort(byName),
        recommended: g === group,
      }));

  const optionButton = (e: CatalogExercise) => (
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
    if (type === "cardio") {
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
    if (timed && (r === null || Number.isNaN(r) || !Number.isInteger(r) || r < 1 || r > 3600)) {
      return setError("Zadej délku série v sekundách (1–3600).");
    }
    if (!timed && (r === null || Number.isNaN(r) || !Number.isInteger(r) || r < 1 || r > 100)) {
      return setError("Zadej počet opakování (1–100).");
    }
    if (kg !== null && (Number.isNaN(kg) || kg < 0 || kg > 500)) return setError("Váha musí být od 0 do 500 kg.");
    onSave({
      exercise: selected,
      plan: {
        type: "strength",
        exercise_id: selected.code,
        name: selected.name,
        ...(original?.type === "strength" && original.rest_s !== undefined ? { rest_s: original.rest_s } : {}),
        sets: Array.from({ length: setCount }, () =>
          timed ? { kind: "working" as const, duration_s: r!, weight_kg: kg } : { kind: "working" as const, reps: r!, weight_kg: kg },
        ),
      },
    });
  }

  return (
    <Sheet title={addMode ? "Přidat cvik" : "Nahradit cvik"} onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        {original
          ? `Místo „${original.name}“ uděláš jiný cvik. Trenér v protokolu uvidí, co jsi dělal místo plánu.`
          : "Cvik navíc, který v plánu není (třeba plank na konec). Přidá se na konec tréninku a trenér ho v protokolu uvidí jako přidaný."}
      </p>

      {hasLoggedSets ? (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
          U cviku už máš zapsané série. Nejdřív je smaž (klepni na sérii → Smazat), pak ho můžeš nahradit.
        </p>
      ) : adding ? (
        <>
          <h3 className="font-heading text-base font-bold">Nový cvik do číselníku</h3>
          <ExerciseFields value={adding} onChange={setAdding} typeLocked={!addMode} />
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
              // Replacing: keep the keyboard down so the recommendations are visible.
              autoFocus={addMode}
            />
          </div>
          {groups.length > 1 ? (
            <div
              data-no-swipe
              className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
              role="radiogroup"
              aria-label="Partie"
            >
              {[null, ...groups].map((g) => (
                <button
                  key={g ?? "all"}
                  type="button"
                  role="radio"
                  aria-checked={filter === g}
                  onClick={() => setGroupFilter(g)}
                  className={cn(
                    "h-11 shrink-0 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors",
                    filter === g ? "bg-brand-gradient text-primary-foreground" : "bg-secondary text-muted-foreground",
                  )}
                >
                  {g ? MUSCLE_GROUPS[g] : "Vše"}
                </button>
              ))}
            </div>
          ) : null}
          <ul className="flex max-h-[42dvh] flex-col gap-1 overflow-y-auto">
            {sections.map((section) => (
              <Fragment key={section.key}>
                {section.label ? (
                  <li
                    className={cn(
                      "sticky top-0 z-10 bg-card px-1 pt-3 pb-1 text-xs font-semibold tracking-widest uppercase first:pt-1",
                      section.recommended ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    {section.label}
                    <span className="ml-1.5 font-normal tracking-normal normal-case">{section.items.length}</span>
                  </li>
                ) : null}
                {section.items.map((e) => optionButton(e))}
              </Fragment>
            ))}
            {!sections.some((s) => s.items.length) ? (
              <li className="px-1 text-sm text-muted-foreground">Nic nenalezeno.</li>
            ) : null}
          </ul>
          <Button
            variant="secondary"
            className="h-12 rounded-2xl"
            onClick={() => setAdding(emptyDraft(original?.type ?? "strength", query.trim()))}
          >
            <Plus aria-hidden="true" />
            {query.trim() ? `Přidat „${query.trim()}“ do číselníku` : "Přidat nový cvik do číselníku"}
          </Button>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-secondary px-4 py-3">
            <span className="flex min-w-0 flex-col">
              <span className="text-xs text-muted-foreground">{addMode ? "Nový cvik" : "Náhrada"}</span>
              <span className="truncate font-semibold">{selected.name}</span>
            </span>
            <Button variant="ghost" className="h-11 rounded-xl" onClick={() => setSelected(null)}>
              Změnit
            </Button>
          </div>

          {type === "strength" ? (
            <>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1" role="radiogroup" aria-label="Série na">
              {([false, true] as const).map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  role="radio"
                  aria-checked={timed === value}
                  onClick={() => {
                    setTimed(value);
                    setReps(value ? "30" : "10");
                  }}
                  className={cn(
                    "h-11 rounded-lg text-sm font-semibold",
                    timed === value ? "bg-card text-foreground" : "text-muted-foreground",
                  )}
                >
                  {value ? "Na čas" : "Na opakování"}
                </button>
              ))}
            </div>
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
                <span className="text-sm font-semibold">{timed ? "Sekund" : "Opakování"}</span>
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
            </>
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
            Tohle je plán {addMode ? "cviku" : "náhrady"}. Skutečné hodnoty pak zapíšeš u každé série jako obvykle.
          </p>
          <Button className="h-12 rounded-2xl font-bold" onClick={save}>
            {addMode ? "Přidat do tréninku" : "Nahradit"}
          </Button>
        </>
      )}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {exercise?.replacedWith && original && onRevert && !hasLoggedSets && !adding ? (
        <Button variant="ghost" className="h-11 rounded-2xl text-muted-foreground" onClick={onRevert}>
          Zpět na původní plán ({original.name})
        </Button>
      ) : null}
      {exercise?.added && onRemove && !hasLoggedSets && !adding ? (
        <Button variant="ghost" className="h-11 rounded-2xl text-destructive" onClick={onRemove}>
          Odebrat přidaný cvik z tréninku
        </Button>
      ) : null}
    </Sheet>
  );
}

