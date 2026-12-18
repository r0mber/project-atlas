import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getActiveSession } from "@/lib/data/workout-sessions";
import { getCatalog } from "@/lib/data/exercises";
import { getLastTimes, getProgressSets } from "@/lib/data/progress";
import { getGoalList } from "@/lib/data/goals";
import { goalTag } from "@/lib/goals/schema";
import { todayKey } from "@/lib/progress/dates";
import { averageByKey } from "@/lib/workout/last-time";
import { addToBook, type RecordBook } from "@/lib/workout/records";
import { AVG_DAYS } from "@/lib/workout/summary";
import { WorkoutRunner } from "./_components/workout-runner";

export const metadata: Metadata = { title: "Trénink" };

/** Workout mode for the running workout. Start one from the home screen. */
export default async function WorkoutPage() {
  const [active, catalog, lastTimes, history, goals] = await Promise.all([
    getActiveSession(),
    getCatalog(),
    getLastTimes(),
    getProgressSets(),
    getGoalList(),
  ]);

  if (!active.ok) {
    return (
      <div className="flex flex-col gap-4">
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {active.error}
        </p>
        <Link href="/" className="text-sm text-primary">
          Zpět na Domů
        </Link>
      </div>
    );
  }
  if (!active.value) redirect("/");

  // Bests for live records, and the 6-week average for the Minule card (both from finished workouts only).
  let recordBook: RecordBook | null = null;
  let averages = null;
  if (history.ok) {
    recordBook = {};
    for (const s of history.value) addToBook(recordBook, s.key, s);
    const start = Date.parse(active.value.startedAt);
    averages = averageByKey(history.value, start - AVG_DAYS * 86_400_000, start);
  }

  // Active goals per exercise code, shown as a quiet tag (information only, the plan stays).
  const goalTags: Record<string, string[]> = {};
  const today = todayKey();
  for (const g of goals.ok ? goals.value : []) {
    if (g.status !== "active" || !g.exercise_id) continue;
    (goalTags[g.exercise_id] ??= []).push(goalTag(g, today));
  }

  // Without the catalog (migration not run yet) the workout still runs, only replacing has nothing to pick from.
  return (
    <WorkoutRunner
      session={active.value}
      catalog={catalog.ok ? catalog.value : []}
      lastTimes={lastTimes.ok ? lastTimes.value : null}
      recordBook={recordBook}
      averages={averages}
      goalTags={goalTags}
    />
  );
}
