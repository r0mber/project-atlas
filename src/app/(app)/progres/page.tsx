import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Trophy } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { BodyWeight } from "@/components/progress/body-weight";
import { WeeklySets } from "@/components/progress/weekly-sets";
import { getCatalog } from "@/lib/data/exercises";
import { getBodyWeights, getProgressSets } from "@/lib/data/progress";
import { smoothWeights, trendChange, weightsByDay } from "@/lib/progress/body";
import { shortDay } from "@/lib/progress/dates";
import { weeklySets } from "@/lib/progress/weekly";
import { exerciseOverviews, fmtMetric, METRICS, progressHref } from "@/lib/progress/stats";

export const metadata: Metadata = { title: "Progres" };

/**
 * Body weight trend, work sets per muscle group per week, and every exercise done so far
 * (latest first; each opens its charts and records).
 */
export default async function ProgressPage() {
  const [sets, weights, catalog] = await Promise.all([getProgressSets(), getBodyWeights(), getCatalog()]);
  const smoothed = weights.ok ? smoothWeights(weightsByDay(weights.value)) : [];
  const groupOf = new Map(catalog.ok ? catalog.value.map((e) => [e.code, e.muscleGroup]) : []);

  return (
    <>
      <PageHeader title="Progres" />
      {!sets.ok ? (
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {sets.error}
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          {smoothed.length ? <BodyWeight points={smoothed} change30={trendChange(smoothed, 30)} /> : null}
          {sets.value.length ? <WeeklySets data={weeklySets(sets.value, (code) => groupOf.get(code))} /> : null}
          <ExerciseList overviews={exerciseOverviews(sets.value)} />
        </div>
      )}
    </>
  );
}

function ExerciseList({ overviews }: { overviews: ReturnType<typeof exerciseOverviews> }) {
  if (!overviews.length) {
    return (
      <p className="rounded-3xl bg-card p-6 text-sm leading-relaxed text-muted-foreground">
        Zatím tu nic není. Po prvním dokončeném tréninku tady uvidíš u každého cviku graf a osobní rekordy.
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-[13px] font-semibold text-muted-foreground">Cviky ({overviews.length})</h2>
      <ul className="flex flex-col gap-2">
        {overviews.map((o) => (
          <li key={o.key}>
            <Link
              href={progressHref(o)}
              className="flex min-h-16 items-center gap-3 rounded-2xl bg-card px-4 py-3"
            >
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-1.5 font-semibold">
                  <span className="truncate">{o.name}</span>
                  {o.recentRecord ? (
                    <Trophy className="size-4 shrink-0 text-primary" aria-label="nový rekord v posledním tréninku" />
                  ) : null}
                </span>
                <span className="text-xs text-muted-foreground">
                  {o.sessions}× · naposledy {shortDay(o.lastDay)}
                </span>
              </div>
              {o.headline ? (
                <div className="flex shrink-0 flex-col items-end">
                  <span className="font-heading text-lg font-bold tabular-nums">
                    {fmtMetric(o.headline.metric, o.headline.value)}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{METRICS[o.headline.metric].label.toLowerCase()}</span>
                </div>
              ) : null}
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
