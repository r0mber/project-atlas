import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getActiveSession } from "@/lib/data/workout-sessions";
import { getCatalog } from "@/lib/data/exercises";
import { getLastTimes, getRecordBook } from "@/lib/data/progress";
import { WorkoutRunner } from "./_components/workout-runner";

export const metadata: Metadata = { title: "Trénink" };

/** Workout mode for the running workout. Start one from the home screen. */
export default async function WorkoutPage() {
  const [active, catalog, lastTimes, recordBook] = await Promise.all([
    getActiveSession(),
    getCatalog(),
    getLastTimes(),
    getRecordBook(),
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

  // Without the catalog (migration not run yet) the workout still runs, only replacing has nothing to pick from.
  return (
    <WorkoutRunner
      session={active.value}
      catalog={catalog.ok ? catalog.value : []}
      lastTimes={lastTimes.ok ? lastTimes.value : null}
      recordBook={recordBook.ok ? recordBook.value : null}
    />
  );
}
