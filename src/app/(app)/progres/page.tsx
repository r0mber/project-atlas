import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Trophy } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { BodyComposition } from "@/components/progress/body-composition";
import { BodyWeight } from "@/components/progress/body-weight";
import { Waist } from "@/components/progress/waist";
import { VolumeStats } from "@/components/progress/volume-stats";
import { WeeklySets } from "@/components/progress/weekly-sets";
import { TrainingLoad } from "@/components/progress/training-load";
import { getFinishedSessions } from "@/lib/data/workout-sessions";
import { defaultLoadRange, trainingLoad } from "@/lib/progress/load";
import { StrengthLevelsView } from "@/components/progress/strength-levels";
import { getCatalog } from "@/lib/data/exercises";
import { getBodyMeasurements, getBodyWeights, getProgressSets } from "@/lib/data/progress";
import { MUSCLE_GROUPS } from "@/lib/exercises/catalog";
import { smoothWeights, trendChange, weightsByDay, type BodyMeasurement } from "@/lib/progress/body";
import { shortDay, todayKey } from "@/lib/progress/dates";
import { weeklySets } from "@/lib/progress/weekly";
import { strengthLevels } from "@/lib/progress/strength";
import { exerciseOverviews, fmtMetric, METRICS, progressHref } from "@/lib/progress/stats";
import { DEFAULT_PERIOD, parsePeriod, volumeStats, type GroupKey, type PeriodKey } from "@/lib/progress/volume";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/atlas-logo";

export const metadata: Metadata = { title: "Progres" };

type Tab = "cviky" | "statistiky" | "sila";

const TAB_LABEL: Record<Tab, string> = { cviky: "Cviky", statistiky: "Statistiky", sila: "Síla" };

const parseGroup = (v: unknown): GroupKey | null =>
  typeof v === "string" && (v === "other" || v in MUSCLE_GROUPS) ? (v as GroupKey) : null;

/**
 * Three tabs: "Cviky" lists every exercise done so far (each opens its charts and records), "Síla" shows the
 * strength level of the main lifts vs body weight,
 * "Statistiky" shows lifted weight per muscle group over a chosen period, weekly sets, training load and body weight.
 */
export default async function ProgressPage({ searchParams }: PageProps<"/progres">) {
  const query = await searchParams;
  const tab: Tab = query.tab === "statistiky" || query.tab === "sila" ? query.tab : "cviky";
  const period = parsePeriod(query.obdobi);
  const focus = parseGroup(query.partie);

  const [sets, weights, measurements, catalog, finished] = await Promise.all([
    getProgressSets(),
    tab !== "cviky" ? getBodyWeights() : null,
    tab === "statistiky" ? getBodyMeasurements() : null,
    getCatalog(),
    tab === "statistiky" ? getFinishedSessions(2000) : null,
  ]);
  const today = todayKey();
  const range = defaultLoadRange(today);
  const load = finished?.ok && finished.value.length ? trainingLoad(finished.value, range.from, range.to, today) : null;
  const groupOf = new Map(catalog.ok ? catalog.value.map((e) => [e.code, e.muscleGroup]) : []);

  const href = (q: { obdobi?: PeriodKey; partie?: GroupKey | null }) => {
    const params = new URLSearchParams({ tab: "statistiky" });
    const p = q.obdobi ?? period;
    if (p !== DEFAULT_PERIOD) params.set("obdobi", p);
    const g = q.partie === undefined ? focus : q.partie;
    if (g) params.set("partie", g);
    return `/progres?${params}`;
  };

  return (
    <>
      <PageHeader title="Progres" />
      <nav aria-label="Pohled" className="mb-5 grid grid-cols-3 gap-1 rounded-full bg-card p-1">
        {(["cviky", "statistiky", "sila"] as const).map((t) => (
          <Link
            key={t}
            href={t === "cviky" ? "/progres" : t === "sila" ? "/progres?tab=sila" : href({})}
            replace
            scroll={false}
            aria-current={t === tab ? "page" : undefined}
            className={cn(
              "flex h-11 items-center justify-center rounded-full text-sm font-semibold",
              t === tab ? "bg-secondary text-foreground" : "text-muted-foreground",
            )}
          >
            {TAB_LABEL[t]}
          </Link>
        ))}
      </nav>
      {!sets.ok ? (
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {sets.error}
        </p>
      ) : tab === "cviky" ? (
        <ExerciseList overviews={exerciseOverviews(sets.value)} />
      ) : tab === "sila" ? (
        <StrengthLevelsView
          data={strengthLevels(sets.value, weights?.ok ? smoothWeights(weightsByDay(weights.value)) : [])}
        />
      ) : (
        <Stats
          stats={volumeStats(sets.value, (code) => groupOf.get(code), period)}
          weekly={sets.value.length ? weeklySets(sets.value, (code) => groupOf.get(code)) : null}
          weights={weights?.ok ? weights.value : []}
          measurements={measurements?.ok ? measurements.value : []}
          load={load}
          focus={focus}
          href={href}
        />
      )}
    </>
  );
}

function Stats({
  stats,
  weekly,
  weights,
  measurements,
  load,
  focus,
  href,
}: {
  stats: ReturnType<typeof volumeStats>;
  weekly: ReturnType<typeof weeklySets> | null;
  weights: { startedAt: string; kg: number }[];
  measurements: BodyMeasurement[];
  load: ReturnType<typeof trainingLoad> | null;
  focus: GroupKey | null;
  href: (q: { obdobi?: PeriodKey; partie?: GroupKey | null }) => string;
}) {
  const smoothed = weights.length ? smoothWeights(weightsByDay(weights)) : [];
  return (
    <div className="flex flex-col gap-5">
      <VolumeStats data={stats} focus={focus} href={href} />
      {weekly ? <WeeklySets data={weekly} /> : null}
      {load ? <TrainingLoad weeks={load.weeks} current={load.current} /> : null}
      <BodyWeight points={smoothed} change30={trendChange(smoothed, 30)} />
      <Waist measurements={measurements} weights={smoothed} />
      <BodyComposition measurements={measurements} />
    </div>
  );
}

function ExerciseList({ overviews }: { overviews: ReturnType<typeof exerciseOverviews> }) {
  if (!overviews.length) {
    return (
      <EmptyState title="Zatím tu nic není">
        Po prvním dokončeném tréninku tady uvidíš u každého cviku graf a osobní rekordy.
      </EmptyState>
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
