"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, GripVertical, Minus, Plus, RotateCcw, Unlink2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { summarizeExercise } from "@/lib/format-plan";
import type { PlannedExercise, PlannedSet } from "@/lib/schemas/plan";
import { linkedWithNext, type GroupChanges } from "@/lib/workout/logic";
import type { LastSet } from "@/lib/workout/last-time";
import type { CatalogExercise } from "@/lib/exercises/catalog";
import { ROW_GAP, useDragList } from "../../_components/use-drag-list";
import { ReplaceSheet, type Replacement } from "../../_components/replace-sheet";
import { CheckInForm } from "./checkin-form";
import type { Baseline } from "@/lib/readiness";

export type PlanRow = {
  /** Plan index as a string (list key); "add-…" for an exercise added here. */
  id: string;
  /** null = added here, not in the trainer's plan. */
  planIndex: number | null;
  /** Superset letter as planned (null = none). */
  planGroup: string | null;
  group: string | null;
  name: string;
  /** The trainer's plan for this exercise (never changed here). */
  plan: PlannedExercise;
  /** My own sets for today (strength only); null = as the trainer planned. */
  sets: PlannedSet[] | null;
  /** "60 kg × 8, 8, 7" from the last workout with this exercise. */
  last: string | null;
  /** Sets of the last workout with this exercise (strength), for the bars. */
  lastSets: LastSet[] | null;
  /** Added before the start (not in the trainer's plan): the catalog exercise. */
  added: { exerciseId: string } | null;
};

/** Last time per catalog code (for exercises added before the start). */
export type LastByCode = Record<string, { summary: string | null; sets: LastSet[] | null }>;

/**
 * Before the workout: 1) go through the plan (today vs. last time), reorder it and join / split
 * supersets the same way as in the workout overview, 2) how do I feel, 3) start.
 */
export function PlanReview({
  plannedId,
  rows: initial,
  catalog: initialCatalog,
  lastByCode,
  readiness,
}: {
  plannedId: string;
  rows: PlanRow[];
  catalog: CatalogExercise[];
  lastByCode: LastByCode;
  readiness: { baseline: Baseline | null; count: number };
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [rows, setRows] = useState(initial);
  const [catalog, setCatalog] = useState(initialCatalog);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const setSets = (id: string, sets: PlannedSet[] | null) =>
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        // An added exercise has no trainer's plan to go back to: its own plan changes.
        if (r.added) return sets && r.plan.type === "strength" ? { ...r, plan: { ...r.plan, sets } } : r;
        return { ...r, sets };
      }),
    );

  function addExercise({ exercise, plan }: Replacement) {
    const last = lastByCode[exercise.code];
    const id = `add-${crypto.randomUUID()}`;
    setRows((prev) => [
      ...prev,
      {
        id,
        planIndex: null,
        planGroup: null,
        group: null,
        name: exercise.name,
        plan,
        sets: null,
        last: last?.summary ?? null,
        lastSets: plan.type === "strength" ? (last?.sets ?? null) : null,
        added: { exerciseId: exercise.id },
      },
    ]);
    setAdding(false);
  }

  const removeAdded = (id: string) => setRows((prev) => prev.filter((r) => r.id !== id));
  const { list, drag, link, unlink, rowRef, rowStyle, handleProps } = useDragList({
    items: rows,
    onReorder: setRows,
    onGroups: (changes: GroupChanges) =>
      setRows((prev) => prev.map((r) => (changes.has(r.id) ? { ...r, group: changes.get(r.id) ?? null } : r))),
  });

  const changed = rows.some((r, i) => r.planIndex !== i || r.group !== r.planGroup || r.sets !== null);
  // null = as planned; "" = split from the planned superset.
  const layout = changed
    ? JSON.stringify(
        rows.map((r) =>
          r.added
            ? { added: { exercise_id: r.added.exerciseId, plan: r.plan }, superset: r.group }
            : {
                plan_index: r.planIndex,
                superset: r.group === r.planGroup ? null : (r.group ?? ""),
                ...(r.sets ? { sets: r.sets } : {}),
              },
        ),
      )
    : undefined;

  return (
    <div className="flex flex-col gap-5">
      <ol className="flex gap-1.5 text-xs font-semibold" aria-label="Kroky">
        {["Plán", "Jak se cítím", "Start"].map((label, i) => (
          <li
            key={label}
            aria-current={step === i + 1 ? "step" : undefined}
            className={cn("flex flex-1 flex-col gap-1.5", i + 1 <= step ? "text-primary" : "text-muted-foreground")}
          >
            <span className={cn("h-1 rounded-full", i + 1 <= step ? "bg-brand-gradient" : "bg-muted")} aria-hidden="true" />
            {i + 1} {label}
          </li>
        ))}
      </ol>

      {step === 1 ? (
        <>
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-lg font-bold">Plán vs. minule</h2>
            <p className="text-sm text-muted-foreground">
              Za úchyt vlevo cvik přesuneš. Když ho podržíš nad jiným cvikem a pustíš, spojí se do supersérie. Klepnutím
              cvik rozbalíš a můžeš si upravit série, opakování a kg. Dole můžeš přidat cvik navíc. Plán trenéra zůstane, jak
              je.
            </p>
          </div>

          <ol className="flex flex-col" style={{ gap: ROW_GAP }}>
            {list.map((r, i) => {
              const dragging = drag?.id === r.id;
              const target = link?.id === r.id ? link : null;
              const linkedDown = linkedWithNext(list, i);
              return (
                <li key={r.id} ref={rowRef(r.id)} style={rowStyle(r.id)} className={cn("relative", dragging && "z-30")}>
                  <div
                    className={cn(
                      "flex items-start gap-1 rounded-[18px] border border-border bg-card py-2 pr-3 pl-1 transition-colors",
                      r.group && "border-l-4 border-l-info",
                      target && (target.armed ? "border-info bg-info/15 ring-2 ring-info" : "ring-1 ring-info/50"),
                      dragging && "scale-[1.02] shadow-2xl shadow-black/60",
                    )}
                  >
                    <button
                      type="button"
                      {...handleProps(r.id, i)}
                      aria-label={`Přesunout: ${r.name} (šipky nahoru a dolů)`}
                      className={cn(
                        "flex size-11 shrink-0 touch-none items-center [-webkit-touch-callout:none] justify-center rounded-xl text-muted-foreground select-none",
                        dragging ? "cursor-grabbing text-primary" : "cursor-grab",
                      )}
                    >
                      <GripVertical aria-hidden="true" className="size-5" />
                    </button>
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-1.5">
                      <button
                        type="button"
                        onClick={() => r.plan.type === "strength" && toggle(r.id)}
                        aria-expanded={r.plan.type === "strength" ? open.has(r.id) : undefined}
                        className="flex flex-col gap-1.5 text-left"
                      >
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={cn("font-semibold", r.plan.type === "cardio" && "text-info")}>
                            <span className="mr-1.5 font-heading text-sm text-muted-foreground">{i + 1}</span>
                            {r.name}
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            {r.added && !target?.armed ? (
                              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">
                                přidaný
                              </span>
                            ) : null}
                            {target?.armed ? (
                              <span className="text-xs font-semibold text-info">pusť = supersérie</span>
                            ) : r.group ? (
                              <span className="rounded-full bg-info/15 px-2 py-0.5 text-[11px] font-bold text-info">
                                Supersérie {r.group}
                              </span>
                            ) : null}
                            {r.plan.type === "strength" ? (
                              <ChevronDown
                                aria-hidden="true"
                                className={cn("size-4 text-muted-foreground transition-transform", open.has(r.id) && "rotate-180")}
                              />
                            ) : null}
                          </span>
                        </span>
                        <span className="grid grid-cols-[3.5rem_1fr] gap-y-0.5 text-sm">
                          <span className="font-semibold text-primary">Dnes</span>
                          <span>
                            {today(r)}
                            {r.sets ? (
                              <span className="ml-1.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                                upraveno
                              </span>
                            ) : null}
                          </span>
                          {r.sets ? (
                            <>
                              <span className="text-muted-foreground">Trenér</span>
                              <span className="text-muted-foreground">{summarizeExercise(r.plan)}</span>
                            </>
                          ) : null}
                          <span className="text-muted-foreground">Minule</span>
                          <span className="text-muted-foreground">{r.last ?? "ještě nebylo"}</span>
                        </span>
                      </button>
                      {open.has(r.id) && r.plan.type === "strength" ? (
                        <SetsEditor row={r} onChange={(sets) => setSets(r.id, sets)} />
                      ) : null}
                      {r.added ? (
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-11 w-fit rounded-xl px-2 text-muted-foreground"
                          onClick={() => removeAdded(r.id)}
                        >
                          <X aria-hidden="true" />
                          Odebrat přidaný cvik
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  {linkedDown && !drag ? (
                    <button
                      type="button"
                      onClick={() => unlink(i)}
                      aria-label={`Rozpojit supersérii: ${r.name} a ${list[i + 1].name}`}
                      className="absolute bottom-0 left-1/2 z-20 flex size-11 -translate-x-1/2 translate-y-[calc(50%+4px)] items-center justify-center"
                    >
                      <span className="flex size-7 items-center justify-center rounded-full bg-background text-info ring-1 ring-info/60">
                        <Unlink2 className="size-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ol>

          <Button
            type="button"
            variant="secondary"
            className="h-12 rounded-2xl"
            onClick={() => setAdding(true)}
            disabled={rows.filter((r) => r.added).length >= 20}
          >
            <Plus aria-hidden="true" />
            Přidat cvik
          </Button>

          {changed ? (
            <p className="text-xs text-muted-foreground">
              Máš úpravy proti plánu trenéra (pořadí, supersérie, série nebo přidané cviky). Uloží se, až trénink začneš; plán trenéra zůstane beze změny.
              <button type="button" className="ml-1 font-semibold text-primary underline-offset-2 hover:underline" onClick={() => setRows(initial)}>
                Vrátit podle plánu
              </button>
            </p>
          ) : null}

          <Button className="h-14 rounded-2xl text-[17px] font-bold" onClick={() => setStep(2)}>
            Dál: jak se cítím
            <ChevronRight aria-hidden="true" />
          </Button>
        </>
      ) : (
        <>
          <Button variant="ghost" className="-ml-2 h-11 w-fit rounded-full px-3 text-muted-foreground" onClick={() => setStep(1)}>
            Zpět na plán
          </Button>
          <CheckInForm plannedId={plannedId} layout={layout} readiness={readiness} />
        </>
      )}

      {adding ? (
        <ReplaceSheet
          exercise={null}
          catalog={catalog}
          hasLoggedSets={false}
          onSave={addExercise}
          onCatalogAdd={(e) => setCatalog((prev) => [...prev, e])}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </div>
  );
}

const nf = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 });

function today(r: PlanRow) {
  return r.sets && r.plan.type === "strength" ? summarizeExercise({ ...r.plan, sets: r.sets }) : summarizeExercise(r.plan);
}

type Amount = { reps: number | null; durationS: number | null; weightKg: number | null };

const fromPlanned = (s: PlannedSet): Amount => ({
  reps: s.reps ?? null,
  durationS: s.duration_s ?? null,
  weightKg: s.weight_kg ?? null,
});

/** kg × reps, else reps, else seconds: what the bars compare. */
const size = (a: Amount) => (a.durationS ?? a.reps ?? 0) * Math.max(1, a.weightKg ?? 1);

function amountLabel(a: Amount) {
  const amount = a.durationS !== null ? `${a.durationS} s` : `${a.reps ?? 0}×`;
  return a.weightKg ? `${amount} ${nf.format(a.weightKg)} kg` : amount;
}

/**
 * Expanded exercise: today's sets with steppers (reps or seconds, kg), add / remove a set,
 * back to the trainer's plan, and bars "last time vs. today" per set.
 */
function SetsEditor({ row, onChange }: { row: PlanRow; onChange: (sets: PlannedSet[] | null) => void }) {
  if (row.plan.type !== "strength") return null;
  const trainer = row.plan.sets;
  const sets = row.sets ?? trainer;

  function update(index: number, patch: Partial<PlannedSet>) {
    const next = sets.map((s, i) => (i === index ? { ...s, ...patch } : s));
    onChange(same(next, trainer) ? null : next);
  }
  function addSet() {
    const last = sets[sets.length - 1];
    const next = [...sets, { ...last, kind: last.kind === "warmup" ? ("working" as const) : last.kind }];
    onChange(next.length > 20 ? sets : next);
  }
  function removeSet() {
    if (sets.length <= 1) return;
    const next = sets.slice(0, -1);
    onChange(same(next, trainer) ? null : next);
  }

  const lastWork = (row.lastSets ?? []).filter((s) => s.kind !== "warmup");
  const todayWork = sets.filter((s) => s.kind !== "warmup").map(fromPlanned);
  const barCount = Math.max(lastWork.length, todayWork.length);
  const max = Math.max(1, ...lastWork.map(size), ...todayWork.map(size));

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-3" data-no-swipe>
      <ol className="flex flex-col gap-2">
        {sets.map((set, i) => {
          const timed = set.duration_s !== undefined;
          return (
            <li key={i} className="grid grid-cols-[2.25rem_1fr_1fr] items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                {set.kind === "warmup" ? "R" : `${i + 1 - sets.slice(0, i).filter((s) => s.kind === "warmup").length}.`}
              </span>
              <Step
                label={timed ? "s" : "op."}
                value={timed ? (set.duration_s ?? 0) : (set.reps ?? 0)}
                step={timed ? 5 : 1}
                min={1}
                max={timed ? 3600 : 100}
                onChange={(v) =>
                  update(i, timed ? { duration_s: v } : { reps: v, reps_max: set.reps_max && set.reps_max < v ? undefined : set.reps_max })
                }
              />
              <Step
                label="kg"
                value={set.weight_kg ?? 0}
                step={2.5}
                min={0}
                max={500}
                empty={set.weight_kg == null}
                onChange={(v) => update(i, { weight_kg: v === 0 ? null : v })}
              />
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" className="h-11 rounded-xl px-3" onClick={addSet}>
          <Plus aria-hidden="true" />
          Série
        </Button>
        <Button type="button" variant="secondary" className="h-11 rounded-xl px-3" onClick={removeSet} disabled={sets.length <= 1}>
          <Minus aria-hidden="true" />
          Série
        </Button>
        {row.sets ? (
          <Button type="button" variant="ghost" className="h-11 rounded-xl px-3 text-muted-foreground" onClick={() => onChange(null)}>
            <RotateCcw aria-hidden="true" />
            Podle trenéra
          </Button>
        ) : null}
      </div>

      {lastWork.length ? (
        <div className="flex flex-col gap-1.5" aria-label="Minule a dnes po sériích">
          <div className="flex gap-3 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-3 rounded-full bg-muted-foreground/50" aria-hidden="true" />
              minule
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-3 rounded-full bg-brand-gradient" aria-hidden="true" />
              dnes
            </span>
          </div>
          {Array.from({ length: barCount }, (_, i) => {
            const last = lastWork[i] ? { reps: lastWork[i].reps, durationS: lastWork[i].durationS, weightKg: lastWork[i].weightKg } : null;
            const now = todayWork[i] ?? null;
            return (
              <div key={i} className="grid grid-cols-[1.5rem_1fr] items-center gap-x-2 gap-y-0.5 text-[11px]">
                <span className="row-span-2 font-semibold text-muted-foreground">{i + 1}.</span>
                <Bar value={last} max={max} className="bg-muted-foreground/50" />
                <Bar value={now} max={max} className="bg-brand-gradient" />
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function Bar({ value, max, className }: { value: Amount | null; max: number; className: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted/60">
        {value ? (
          <span className={cn("block h-full rounded-full", className)} style={{ width: `${Math.max(4, (size(value) / max) * 100)}%` }} />
        ) : null}
      </span>
      <span className="w-20 shrink-0 text-right tabular-nums text-muted-foreground">{value ? amountLabel(value) : "–"}</span>
    </span>
  );
}

function Step({
  label,
  value,
  step,
  min,
  max,
  empty,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  min: number;
  max: number;
  empty?: boolean;
  onChange: (value: number) => void;
}) {
  const bump = (by: number) => onChange(Math.min(max, Math.max(min, Math.round((value + by) * 100) / 100)));
  return (
    <span className="flex h-11 items-stretch overflow-hidden rounded-xl bg-secondary">
      <button type="button" className="flex w-10 items-center justify-center text-muted-foreground active:bg-muted" onClick={() => bump(-step)} aria-label={`${label} méně`}>
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <span className="flex flex-1 items-center justify-center gap-1 font-heading text-base font-bold tabular-nums">
        {empty ? "–" : nf.format(value)}
        <span className="font-sans text-[11px] font-normal text-muted-foreground">{label}</span>
      </span>
      <button type="button" className="flex w-10 items-center justify-center text-muted-foreground active:bg-muted" onClick={() => bump(step)} aria-label={`${label} více`}>
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </span>
  );
}

function same(a: PlannedSet[], b: PlannedSet[]) {
  return JSON.stringify(a) === JSON.stringify(b);
}
