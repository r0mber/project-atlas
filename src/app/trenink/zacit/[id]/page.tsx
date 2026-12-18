import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getQueue } from "@/lib/data/planned-workouts";
import { getActiveSession } from "@/lib/data/workout-sessions";
import { getCatalog } from "@/lib/data/exercises";
import { getLastTimes } from "@/lib/data/progress";
import { countLabel } from "@/lib/format-plan";
import { exerciseKey, lastTimeSummary } from "@/lib/workout/last-time";
import { getReadinessReadings } from "@/lib/data/readiness";
import { baselineOf, countOf } from "@/lib/readiness";
import { PlanReview, type LastByCode, type PlanRow } from "./plan-review";

export const metadata: Metadata = { title: "Začít trénink" };

export default async function StartWorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const active = await getActiveSession();
  if (active.ok && active.value) redirect("/trenink");

  const queue = await getQueue();
  const item = queue.ok ? queue.items.find((i) => i.id === id) : undefined;
  if (!item) redirect("/");

  const [lastTimes, catalog, readings] = await Promise.all([getLastTimes(), getCatalog(), getReadinessReadings()]);
  const readingList = readings.ok ? readings.value : [];
  const readiness = { baseline: baselineOf(readingList, "checkin"), count: countOf(readingList, "checkin") };
  const catalogList = catalog.ok ? catalog.value : [];
  const rows: PlanRow[] = item.workout.exercises.map((ex, i) => {
    const key = exerciseKey(
      { code: ex.exercise_id ?? null, replacedCode: null, name: ex.name, replacedWith: null },
      catalogList,
    );
    const last = lastTimes.ok ? lastTimes.value[key] : undefined;
    const group = ex.type === "strength" ? (ex.group ?? null) : null;
    return {
      id: String(i),
      planIndex: i,
      planGroup: group,
      group,
      name: ex.name,
      plan: ex,
      sets: null,
      last: last ? lastTimeSummary(last) : null,
      lastSets: last?.type === "strength" ? last.sets : null,
      added: null,
    };
  });

  // Last time per catalog code, for exercises added here before the start.
  const lastByCode: LastByCode = {};
  if (lastTimes.ok) {
    for (const e of catalogList) {
      const last = lastTimes.value[e.code];
      if (last) lastByCode[e.code] = { summary: lastTimeSummary(last), sets: last.type === "strength" ? last.sets : null };
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/"
        className="-ml-2 flex h-11 w-fit items-center gap-1 rounded-full pr-3 pl-1 text-sm text-muted-foreground"
      >
        <ChevronLeft className="size-5" aria-hidden="true" />
        Domů
      </Link>

      <header className="flex flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-widest text-primary">Před tréninkem</span>
        <h1 className="font-heading text-[30px] leading-tight font-bold">{item.title}</h1>
        <span className="text-sm text-muted-foreground">
          {[item.workout.focus, countLabel(item.workout)].filter(Boolean).join(" · ")}
        </span>
      </header>

      {!active.ok ? (
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {active.error}
        </p>
      ) : null}

      {item.workout.warmup ? (
        <section className="rounded-2xl bg-card px-4 py-3.5">
          <h2 className="text-[13px] font-semibold text-muted-foreground">Rozcvičení</h2>
          <p className="mt-1 text-sm leading-relaxed">{item.workout.warmup}</p>
        </section>
      ) : null}

      {item.workout.coach_notes ? (
        <p className="rounded-2xl bg-card px-4 py-3.5 text-sm leading-relaxed">
          <span className="font-semibold text-primary">Trenér: </span>
          {item.workout.coach_notes}
        </p>
      ) : null}

      <PlanReview plannedId={item.id} rows={rows} catalog={catalogList} lastByCode={lastByCode} readiness={readiness} />
    </div>
  );
}
