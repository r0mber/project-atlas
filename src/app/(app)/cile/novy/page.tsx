import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getCatalog } from "@/lib/data/exercises";
import { getGoalList } from "@/lib/data/goals";
import { todayKey } from "@/lib/progress/dates";
import { progressHref } from "@/lib/progress/stats";
import { GoalForm } from "./goal-form";

export const metadata: Metadata = { title: "Cíl" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** New goal (?cvik=<code> prefills the exercise), or edit one (?kod=<goal code>). */
export default async function NewGoalPage({ searchParams }: PageProps<"/cile/novy">) {
  const query = await searchParams;
  const code = first(query.kod)?.trim();
  const preset = first(query.cvik)?.trim();
  const [catalog, goals] = await Promise.all([getCatalog(), getGoalList()]);

  const error = !goals.ok ? goals.error : !catalog.ok ? catalog.error : null;
  const editing = code && goals.ok ? goals.value.find((g) => g.code === code) : undefined;
  if (code && goals.ok && !editing) notFound();

  const exercises = catalog.ok
    ? catalog.value.filter(
        (e) => e.type === "strength" && (!e.archived || e.code === editing?.exercise_id || e.code === preset),
      )
    : [];
  const presetExercise = preset ? exercises.find((e) => e.code === preset) : undefined;
  const back = presetExercise
    ? progressHref({ code: presetExercise.code, name: presetExercise.name })
    : "/cile";

  return (
    <>
      <Link
        href={back}
        className="-ml-2 mb-3 inline-flex h-11 items-center gap-1 rounded-full pr-3 pl-1 text-sm text-muted-foreground"
      >
        <ChevronLeft className="size-5" aria-hidden="true" />
        {presetExercise ? presetExercise.name : "Cíle"}
      </Link>
      <PageHeader title={editing ? "Upravit cíl" : "Nový cíl"} />
      {error ? (
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">{error}</p>
      ) : (
        <GoalForm
          exercises={exercises}
          goal={editing ?? null}
          presetExercise={presetExercise?.code ?? null}
          today={todayKey()}
        />
      )}
    </>
  );
}
