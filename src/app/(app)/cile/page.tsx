import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { GoalCard, goalHref } from "@/components/goals/goal-card";
import { Button } from "@/components/ui/button";
import { getGoals, sortGoals, type GoalWithProgress } from "@/lib/data/goals";
import { todayKey } from "@/lib/progress/dates";
import { GoalActions } from "./goal-actions";

export const metadata: Metadata = { title: "Cíle" };

/** Goals agreed with the coach: active with progress, then achieved and dropped. */
export default async function GoalsPage() {
  await connection();
  const goals = await getGoals();
  const today = todayKey();
  const list = goals.ok ? sortGoals(goals.value) : [];
  const groups: { title: string; items: GoalWithProgress[] }[] = [
    { title: "Aktivní", items: list.filter((g) => g.status === "active") },
    { title: "Splněné", items: list.filter((g) => g.status === "achieved") },
    { title: "Vyřazené", items: list.filter((g) => g.status === "dropped") },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Domluvené s trenérem"
        title="Cíle"
        action={
          <Button asChild className="h-11 rounded-full px-4 font-semibold">
            <Link href="/cile/novy">
              <Plus aria-hidden="true" />
              Přidat
            </Link>
          </Button>
        }
      />

      {!goals.ok ? (
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">{goals.error}</p>
      ) : !list.length ? (
        <div className="flex flex-col gap-3 rounded-[20px] bg-card p-5">
          <h2 className="font-heading text-xl font-bold">Zatím žádný cíl</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Cíl domluvený s trenérem si tu zapíšeš sám, nebo ho po tvém souhlasu zapíše trenér přes konektor. Appka pak
            z tréninků a měření počítá, jak daleko od něj jsi, a splněný cíl sama označí.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((group) =>
            group.items.length ? (
              <section key={group.title} className="flex flex-col gap-2.5">
                <h2 className="text-[13px] font-semibold text-muted-foreground">
                  {group.title} <span className="font-normal">{group.items.length}</span>
                </h2>
                <ul className="flex flex-col gap-3">
                  {group.items.map((goal) => (
                    <li key={goal.code} id={goal.code} className="flex scroll-mt-4 flex-col gap-2">
                      <GoalCard goal={goal} today={today} href={goal.exercise_id ? goalHref(goal) : null} />
                      {goal.note ? (
                        <p className="px-1 text-xs leading-relaxed text-muted-foreground">{goal.note}</p>
                      ) : null}
                      <GoalActions code={goal.code} status={goal.status} manual={goal.type === "manual"} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null,
          )}
        </div>
      )}

      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
        Cíle nejsou součástí gamifikace (žádné XP) a plán nemění. Silové cíle počítají nejlepší výkon za posledních 12
        týdnů, váha a pas se berou z vyhlazeného trendu. Splnění se počítá od dne, kdy cíl vznikl.
      </p>
    </>
  );
}
