"use client";

import { useEffect, useState } from "react";
import { ChevronDown, History } from "lucide-react";
import { cn } from "@/lib/utils";
import { daysBetween, pragueDay } from "@/lib/progress/dates";
import { doneSetsOf, setsOf } from "@/lib/workout/logic";
import type { AverageSets, LastSet, LastTime } from "@/lib/workout/last-time";
import type { SessionExercise, SessionSet } from "@/lib/workout/types";
import { fmtNum } from "./format";

/** Collapsed or expanded, remembered for all exercises and workouts. */
const OPEN_KEY = "atlas.workout.lastOpen";

/** "dnes", "včera", "před 3 dny", "před 12 dny" (+ date when older than a week). */
function whenLabel(startedAt: string, todayIso: string) {
  const day = pragueDay(startedAt);
  const days = daysBetween(day, pragueDay(todayIso));
  const label = days <= 0 ? "dnes" : days === 1 ? "včera" : `před ${days} dny`;
  if (days < 7) return label;
  const [, m, d] = day.split("-");
  return `${label} (${Number(d)}. ${Number(m)}.)`;
}

type Amount = { reps: number | null; durationS: number | null; weightKg: number | null };

/** "80 × 8", "30 s", "10 ×" (body weight), with RPE when known. */
function amountLabel(a: Amount, rpe?: number | null) {
  const amount = a.durationS !== null ? `${a.durationS} s` : `${a.reps ?? 0} ×`;
  const text =
    a.weightKg === null || a.weightKg === 0
      ? amount
      : a.durationS !== null
        ? `${amount} · ${fmtNum(a.weightKg)} kg`
        : `${fmtNum(a.weightKg)} × ${a.reps ?? 0}`;
  return rpe != null ? `${text} · RPE ${fmtNum(rpe)}` : text;
}

/** Size of a set for the bar: kg × reps, else reps, else seconds. */
function size(a: Amount) {
  if (a.durationS !== null) return a.durationS * Math.max(1, a.weightKg ?? 1);
  return (a.reps ?? 0) * Math.max(1, a.weightKg ?? 1);
}

type Delta = { text: string; pct: string | null; worse: boolean };

/** "+2,5 kg" with "+3 %", "−1 opak.", "+5 s", "="; null when it can't be compared. */
function delta(last: Amount, today: Amount): Delta | null {
  const make = (diff: number, base: number, unit: string): Delta => {
    if (Math.abs(diff) < 0.01) return { text: "=", pct: null, worse: false };
    const sign = diff > 0 ? "+" : "−";
    const p = base > 0 ? Math.round((Math.abs(diff) / base) * 100) : null;
    return { text: `${sign}${fmtNum(Math.abs(diff))} ${unit}`, pct: p ? `${sign}${p} %` : null, worse: diff < 0 };
  };
  const dw = (today.weightKg ?? 0) - (last.weightKg ?? 0);
  if (Math.abs(dw) >= 0.01) return make(dw, last.weightKg ?? 0, "kg");
  if (last.durationS !== null && today.durationS !== null) return make(today.durationS - last.durationS, last.durationS, "s");
  if (last.reps !== null && today.reps !== null) return make(today.reps - last.reps, last.reps, "opak.");
  return null;
}

const work = <T extends { kind: string }>(s: T) => s.kind !== "warmup";

/**
 * What was done on this exercise last time, side by side with today, set by set:
 * last time grey, today in the brand gradient, sets still to do dashed as planned.
 * Warm-ups are left out of the comparison. `now` is the start of the running workout.
 */
export function LastTimeCard({
  last,
  average,
  now,
  exercise,
  sets,
}: {
  last: LastTime | undefined;
  /** Average of the last 6 weeks; when there is one, a switch shows it instead of last time. */
  average?: AverageSets;
  now: string;
  exercise: SessionExercise;
  sets: SessionSet[];
}) {
  const [open, setOpen] = useState(true);
  // Tap only: a horizontal swipe here would switch exercises.
  const [mode, setMode] = useState<"last" | "avg">("last");
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from localStorage after hydration
      if (localStorage.getItem(OPEN_KEY) === "0") setOpen(false);
    } catch {
      // Ignore broken storage.
    }
  }, []);

  function toggle() {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(OPEN_KEY, next ? "1" : "0");
    } catch {
      // Not important.
    }
  }

  if (!last) {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-background px-3 py-2.5 text-sm text-muted-foreground">
        <History className="size-4 shrink-0" aria-hidden="true" />
        Tenhle cvik děláš poprvé.
      </p>
    );
  }

  // --- Rows: last time's work sets next to today's (done first, then what is left of the plan) ---
  const canAverage = last.type === "strength" && !!average;
  const avg = canAverage && mode === "avg";
  const lastSets: LastSet[] = avg ? average!.sets : last.type === "strength" ? last.sets.filter(work) : [];
  const ref = avg ? "průměr" : "minule";
  const done = doneSetsOf(sets, exercise.id).filter(work);
  const covered = new Set(setsOf(sets, exercise.id).map((s) => s.plannedIndex));
  const planned =
    exercise.plan.type === "strength" && !exercise.skipped
      ? exercise.plan.sets
          .map((s, i) => ({ s, i }))
          .filter(({ s, i }) => work(s) && !covered.has(i))
          .map(({ s }) => ({ reps: s.reps ?? null, durationS: s.duration_s ?? null, weightKg: s.weight_kg ?? null }))
      : [];
  const today: { amount: Amount; rpe: number | null; done: boolean }[] = [
    ...done.map((s) => ({ amount: s, rpe: s.rpe, done: true })),
    ...planned.map((p) => ({ amount: p, rpe: null, done: false })),
  ];
  const count = Math.max(lastSets.length, today.length);
  const max = Math.max(1, ...lastSets.map(size), ...today.map((t) => size(t.amount)));
  const width = (a: Amount) => `${Math.max(28, Math.round((size(a) / max) * 100))}%`;

  // --- Volume (kg × reps) today against last time, when both lifted weight ---
  const volume = (list: Amount[]) =>
    list.reduce((sum, a) => sum + (a.weightKg ?? 0) * (a.reps ?? 0), 0);
  const lastVolume = volume(lastSets);
  const todayVolume = volume(done);

  // --- One line when collapsed ---
  let summary: string;
  if (last.type === "cardio") {
    summary = cardioLabel(last);
  } else if (done.length && lastSets.length) {
    const bestToday = Math.max(...done.map((s) => s.weightKg ?? 0));
    const bestLast = Math.max(...lastSets.map((s) => s.weightKg ?? 0));
    const dw = bestToday - bestLast;
    summary =
      Math.abs(dw) >= 0.01
        ? `Dnes ${dw > 0 ? "+" : "−"}${fmtNum(Math.abs(dw))} kg${bestLast > 0 ? ` (${dw > 0 ? "+" : "−"}${Math.round((Math.abs(dw) / bestLast) * 100)} %)` : ""} proti ${avg ? "průměru" : "minule"}`
        : `Dnes stejná váha, ${done.length} z ${lastSets.length} sérií`;
  } else {
    const weights = [...new Set(lastSets.map((s) => s.weightKg).filter((w): w is number => !!w))];
    const amounts = lastSets.map((s) => (s.durationS !== null ? `${s.durationS} s` : String(s.reps ?? 0))).join(", ");
    summary = [weights.length ? `${weights.map(fmtNum).join("/")} kg` : null, amounts].filter(Boolean).join(" · ");
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-xl bg-background px-3 pt-1 pb-3">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-2 text-left"
      >
        <History className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
            {avg ? `Ø 6 týdnů · z ${average!.sessions} ${average!.sessions === 1 ? "tréninku" : "tréninků"}` : `Minule · ${whenLabel(last.startedAt, now)}`}
          </span>
          {!open ? <span className="truncate text-sm font-semibold">{summary}</span> : null}
        </span>
        <ChevronDown
          className={cn("size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && canAverage ? (
        <div role="tablist" aria-label="Srovnat s" data-no-swipe className="-mt-1 grid grid-cols-2 gap-1 rounded-xl bg-card p-1">
          {(["last", "avg"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "min-h-11 rounded-lg text-sm font-semibold transition-colors",
                mode === m ? "bg-secondary text-foreground" : "text-muted-foreground",
              )}
            >
              {m === "last" ? "Minule" : "Průměr 6 týdnů"}
            </button>
          ))}
        </div>
      ) : null}

      {open && last.type === "cardio" ? <span className="text-sm font-semibold tabular-nums">{summary}</span> : null}

      {open && last.type === "strength" ? (
        <>
          <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-muted-foreground">
            <Legend className="bg-input">{ref}</Legend>
            <Legend className="bg-brand-gradient">dnes</Legend>
            <Legend className="border-[1.5px] border-dashed border-primary">plán</Legend>
          </div>
          <ol className="flex flex-col gap-2.5">
            {Array.from({ length: count }, (_, i) => {
              const l = lastSets[i];
              const t = today[i];
              const d = l && t?.done ? delta(l, t.amount) : null;
              return (
                <li key={i} className="grid grid-cols-[1.5rem_minmax(0,1fr)_3.5rem] items-center gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">S{i + 1}</span>
                  <span className="flex flex-col gap-1">
                    {l ? (
                      <Bar className="bg-input text-foreground/80" style={{ width: width(l) }}>
                        {amountLabel(l, l.rpe)}
                      </Bar>
                    ) : (
                      <span className="h-[22px] text-xs leading-[22px] text-muted-foreground">
                        {avg ? "v průměru není" : "minule nebyla"}
                      </span>
                    )}
                    {t ? (
                      t.done ? (
                        <Bar className="bg-brand-gradient font-bold text-primary-foreground" style={{ width: width(t.amount) }}>
                          {amountLabel(t.amount, t.rpe)}
                        </Bar>
                      ) : (
                        <Bar
                          className="border-[1.5px] border-dashed border-primary text-primary"
                          style={{ width: width(t.amount) }}
                        >
                          {amountLabel(t.amount)}
                        </Bar>
                      )
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      "flex flex-col text-right text-xs font-bold tabular-nums",
                      d?.worse ? "text-muted-foreground" : "text-primary",
                    )}
                  >
                    {d?.text}
                    {d?.pct ? <span className="font-semibold opacity-80">{d.pct}</span> : null}
                  </span>
                </li>
              );
            })}
          </ol>
          {lastVolume > 0 && todayVolume > 0 ? (
            <div className="flex flex-col gap-1.5 pt-0.5">
              <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
                <span>Objem dnes {fmtNum(Math.round(todayVolume))} kg</span>
                <span>
                  {ref} {fmtNum(Math.round(lastVolume))} kg ({todayVolume >= lastVolume ? "+" : "−"}
                  {Math.round((Math.abs(todayVolume - lastVolume) / lastVolume) * 100)} %)
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-input"
                role="img"
                aria-label={`Dnes ${Math.round((todayVolume / lastVolume) * 100)} % ${avg ? "průměrného" : "minulého"} objemu`}
              >
                <div
                  className="h-full bg-brand-gradient"
                  style={{ width: `${Math.min(100, (todayVolume / lastVolume) * 100)}%` }}
                />
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function cardioLabel(last: Extract<LastTime, { type: "cardio" }>) {
  return (
    [
      last.durationMin !== null ? `${fmtNum(last.durationMin)} min` : null,
      last.distanceKm !== null ? `${fmtNum(last.distanceKm)} km` : null,
      last.avgHr !== null ? `tep ${last.avgHr}` : null,
    ]
      .filter(Boolean)
      .join(" · ") || "bez zapsaných hodnot"
  );
}

function Bar({ className, style, children }: { className: string; style: React.CSSProperties; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "flex h-[22px] max-w-full min-w-fit items-center rounded-md px-2 text-xs font-semibold whitespace-nowrap tabular-nums",
        className,
      )}
      style={style}
    >
      {children}
    </span>
  );
}

function Legend({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("h-2 w-3 rounded-[2px]", className)} aria-hidden="true" />
      {children}
    </span>
  );
}
