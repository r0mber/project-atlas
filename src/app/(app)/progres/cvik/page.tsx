import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Trophy } from "lucide-react";
import { GoalCard } from "@/components/goals/goal-card";
import { LineChart, type ChartPoint } from "@/components/progress/line-chart";
import { getCatalog } from "@/lib/data/exercises";
import { getGoals, sortGoals, type GoalWithProgress } from "@/lib/data/goals";
import { getProgressSets } from "@/lib/data/progress";
import { fmtDue, fmtGoalNum } from "@/lib/goals/schema";
import { longDay, shortDay, todayKey } from "@/lib/progress/dates";
import {
  METRICS,
  MODE_METRICS,
  exerciseMode,
  fmtMetric,
  fmtNum,
  fmtTopSet,
  personalRecords,
  progressHref,
  sessionPoints,
  type MetricKey,
} from "@/lib/progress/stats";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Progres cviku" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Charts, personal records and per-workout history of one exercise. */
export default async function ExerciseProgressPage({ searchParams }: PageProps<"/progres/cvik">) {
  const query = await searchParams;
  // ?cvik=<catalog code>; ?nazev=<name> for exercises outside the catalog and old links.
  const code = first(query.cvik)?.trim();
  const byName = first(query.nazev)?.trim();
  if (!code && !byName) notFound();

  const [loaded, catalog] = await Promise.all([getProgressSets(), code ? getCatalog() : null]);
  if (!loaded.ok) {
    return (
      <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
        {loaded.error}
      </p>
    );
  }
  const sets = loaded.value.filter((s) =>
    code ? s.code === code : s.key === `nazev:${byName}` || s.exercise === byName,
  );
  const catalogEntry = code && catalog?.ok ? catalog.value.find((e) => e.code === code) : undefined;
  // Goals of this exercise (only catalog exercises can have them).
  const goals = code ? await getGoals({ sets: loaded.value }) : null;
  const exerciseGoals = goals?.ok ? sortGoals(goals.value.filter((g) => g.exercise_id === code && g.status !== "dropped")) : [];
  const today = todayKey();

  if (!sets.length) {
    // A catalog exercise not done yet: only its goals.
    if (!catalogEntry || catalogEntry.type !== "strength") notFound();
    return (
      <>
        <BackLink />
        <header className="mb-5 flex flex-col gap-0.5">
          <span className="text-[13px] text-muted-foreground">Zatím bez odcvičeného tréninku</span>
          <h1 className="font-heading text-[28px] leading-tight font-bold tracking-tight md:text-4xl">{catalogEntry.name}</h1>
        </header>
        <ExerciseGoals code={catalogEntry.code} goals={exerciseGoals} today={today} error={goals && !goals.ok ? goals.error : null} />
      </>
    );
  }
  const latest = sets[sets.length - 1];
  const name = latest.exercise;

  const mode = exerciseMode(sets);
  const points = sessionPoints(sets, mode);
  const records = personalRecords(sets, mode, points);
  const metrics = MODE_METRICS[mode];
  const requested = first(query.m) as MetricKey | undefined;
  const metric = requested && metrics.includes(requested) ? requested : metrics[0];

  const chartPoints: ChartPoint[] = points
    .filter((p) => p.values[metric] !== undefined)
    .map((p) => ({
      label: shortDay(p.day),
      value: p.values[metric]!,
      display: fmtMetric(metric, p.values[metric]!),
      detail: `${fmtTopSet(p.top)} · ${p.sets} ${p.sets === 1 ? "série" : p.sets < 5 ? "série" : "sérií"}`,
      record: p.records.includes(metric),
    }));
  const href = (m: MetricKey) => progressHref({ code: latest.code, name }, m);
  // Target line of the nearest active goal on this metric.
  const chartGoal = exerciseGoals.find((g) => g.status === "active" && g.progress.chart?.metric === metric);
  const chartTarget = chartGoal?.progress.chart
    ? {
        value: chartGoal.progress.chart.value,
        label: `Cíl ${fmtGoalNum(chartGoal.progress.chart.value)}${metric === "reps" ? " op." : " kg"}${
          chartGoal.due ? ` do ${fmtDue(chartGoal.due, today)}` : ""
        }`,
      }
    : undefined;

  return (
    <>
      <BackLink />
      <header className="mb-5 flex flex-col gap-0.5">
        <span className="text-[13px] text-muted-foreground">
          {points.length} {points.length === 1 ? "trénink" : points.length < 5 ? "tréninky" : "tréninků"} od{" "}
          {longDay(points[0].day)}
        </span>
        <h1 className="font-heading text-[28px] leading-tight font-bold tracking-tight md:text-4xl">{name}</h1>
      </header>

      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-4 rounded-[20px] bg-card p-4 md:p-5">
          {metrics.length > 1 ? (
            <nav aria-label="Ukazatel" className="flex gap-1.5 overflow-x-auto">
              {metrics.map((m) => (
                <Link
                  key={m}
                  href={href(m)}
                  replace
                  scroll={false}
                  aria-current={m === metric ? "page" : undefined}
                  className={cn(
                    "flex h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold",
                    m === metric ? "bg-brand-gradient text-primary-foreground" : "bg-secondary text-muted-foreground",
                  )}
                >
                  {METRICS[m].label}
                </Link>
              ))}
            </nav>
          ) : null}

          {chartPoints.length ? (
            <LineChart key={metric} points={chartPoints} metric={metric} target={chartTarget} />
          ) : (
            <p className="text-sm text-muted-foreground">Pro tento ukazatel zatím nejsou data.</p>
          )}
          {chartPoints.length === 1 ? (
            <p className="text-sm text-muted-foreground">Čára se objeví po druhém tréninku s tímhle cvikem.</p>
          ) : null}
          <p className="text-xs leading-relaxed text-muted-foreground">{METRICS[metric].hint}</p>
        </section>

        {code ? (
          <ExerciseGoals code={code} goals={exerciseGoals} today={today} error={goals && !goals.ok ? goals.error : null} />
        ) : null}

        <section className="flex flex-col gap-2.5">
          <h2 className="text-[13px] font-semibold text-muted-foreground">Osobní rekordy</h2>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
            {metrics.map((m) => {
              const r = records.best[m];
              if (!r) return null;
              return (
                <Link key={m} href={`/historie/${r.sessionId}`} className="flex flex-col gap-1 rounded-2xl bg-card px-4 py-3.5">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Trophy className="size-3.5 text-primary" aria-hidden="true" />
                    {METRICS[m].label}
                  </span>
                  <span className="font-heading text-[22px] font-bold tabular-nums">{fmtMetric(m, r.value)}</span>
                  <span className="text-xs text-muted-foreground">
                    {[r.detail, shortDay(r.day)].filter(Boolean).join(" · ")}
                  </span>
                </Link>
              );
            })}
          </div>

          {records.byReps.length ? (
            <div className="rounded-2xl bg-card px-4 py-2">
              <h3 className="py-2 text-xs font-semibold text-muted-foreground">Nejtěžší váha podle počtu opakování</h3>
              <ul className="divide-y divide-border">
                {records.byReps.map((r) => (
                  <li key={r.reps}>
                    <Link href={`/historie/${r.sessionId}`} className="flex min-h-11 items-center justify-between gap-3">
                      <span className="text-sm">
                        {r.reps} opak.
                      </span>
                      <span className="flex items-baseline gap-3">
                        <span className="font-semibold tabular-nums">{fmtNum(r.weightKg)} kg</span>
                        <span className="w-14 text-right text-xs text-muted-foreground">{shortDay(r.day)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="text-[13px] font-semibold text-muted-foreground">Tréninky</h2>
          <ul className="flex flex-col gap-2">
            {[...points].reverse().map((p) => (
              <li key={p.sessionId}>
                <Link href={`/historie/${p.sessionId}`} className="flex min-h-14 items-center gap-3 rounded-2xl bg-card px-4 py-2.5">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      {longDay(p.day)}
                      {p.records.length ? <Trophy className="size-3.5 text-primary" aria-label="rekord" /> : null}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      nejlepší série {fmtTopSet(p.top)} · {p.sets} sér.
                    </span>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {p.values[metric] !== undefined ? fmtMetric(metric, p.values[metric]!) : "–"}
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function BackLink() {
  return (
    <Link
      href="/progres"
      className="-ml-2 mb-3 inline-flex h-11 items-center gap-1 rounded-full pr-3 pl-1 text-sm text-muted-foreground"
    >
      <ChevronLeft className="size-5" aria-hidden="true" />
      Progres
    </Link>
  );
}

/** Goals of the exercise and a button to add one (the exercise is prefilled). */
function ExerciseGoals({
  code,
  goals,
  today,
  error,
}: {
  code: string;
  goals: GoalWithProgress[];
  today: string;
  error: string | null;
}) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold text-muted-foreground">Cíle</h2>
        <Link
          href={`/cile/novy?cvik=${encodeURIComponent(code)}`}
          className="-my-2 flex h-11 items-center gap-1 rounded-full px-1 text-sm font-semibold text-primary"
        >
          <Plus className="size-4" aria-hidden="true" />
          Přidat cíl
        </Link>
      </div>
      {error ? (
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">{error}</p>
      ) : goals.length ? (
        <ul className="flex flex-col gap-2">
          {goals.map((g) => (
            <li key={g.code}>
              <GoalCard goal={g} today={today} href={`/cile#${g.code}`} compact />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Zatím žádný cíl u tohoto cviku.</p>
      )}
    </section>
  );
}
