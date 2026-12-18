import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/atlas-logo";
import { RecapOverview } from "@/components/recap/recap-overview";
import { RecapStories } from "@/components/recap/recap-stories";
import { requireUser } from "@/lib/auth";
import { getCatalog } from "@/lib/data/exercises";
import { getGame } from "@/lib/data/game";
import { getProgressSets } from "@/lib/data/progress";
import { getFinishedSessions } from "@/lib/data/workout-sessions";
import { addDays, todayKey } from "@/lib/progress/dates";
import {
  buildRecap,
  defaultPeriod,
  nextPeriod,
  parsePeriod,
  periodKey,
  periodLabel,
  periodName,
  periodRange,
  previousPeriod,
  recapCards,
  type Period,
} from "@/lib/progress/recap";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Rekapitulace" };

/** Monthly / yearly recap (US43): story cards, the last one is the detailed overview. */
export default async function RecapPage({ searchParams }: PageProps<"/historie/rekapitulace">) {
  await requireUser();
  const query = await searchParams;
  const today = todayKey();
  const current: Period = { kind: "month", month: today.slice(0, 7) };
  const asked = parsePeriod(query.obdobi);
  const period = asked && periodRange(asked).from <= today ? asked : defaultPeriod(today);

  const prevRange = periodRange(previousPeriod(period));
  const range = periodRange(period);
  const [sessions, sets, catalog, game] = await Promise.all([
    getFinishedSessions(2000, { from: addDays(prevRange.from, -1), to: addDays(range.to, 2) }),
    getProgressSets(),
    getCatalog(),
    getGame(),
  ]);
  const groupOf = new Map(catalog.ok ? catalog.value.map((e) => [e.code, e.muscleGroup]) : []);

  const toggle = period.kind === "month" ? { kind: "year" as const, year: period.month.slice(0, 4) } : current;
  const prev = previousPeriod(period);
  const next = nextPeriod(period);
  const hasNext = periodRange(next).from <= today;
  const href = (p: Period) => `/historie/rekapitulace?obdobi=${periodKey(p)}`;

  const error = !sessions.ok ? sessions.error : !sets.ok ? sets.error : null;
  const recap =
    sessions.ok && sets.ok
      ? buildRecap({
          period,
          sessions: sessions.value,
          sets: sets.value,
          groupOf: (code) => groupOf.get(code),
          game: game.ok ? game.value : null,
          today,
        })
      : null;

  return (
    <>
      <PageHeader eyebrow="Historie" title="Rekapitulace" />
      <nav aria-label="Měsíc nebo rok" className="mb-3 grid grid-cols-2 gap-1 rounded-full bg-card p-1">
        {(["month", "year"] as const).map((k) => (
          <Link
            key={k}
            href={k === period.kind ? href(period) : href(toggle)}
            replace
            scroll={false}
            aria-current={k === period.kind ? "page" : undefined}
            className={cn(
              "flex h-11 items-center justify-center rounded-full text-sm font-semibold",
              k === period.kind ? "bg-secondary text-foreground" : "text-muted-foreground",
            )}
          >
            {k === "month" ? "Měsíc" : "Rok"}
          </Link>
        ))}
      </nav>
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link
          href={href(prev)}
          replace
          scroll={false}
          aria-label="Předchozí období"
          className="flex size-11 items-center justify-center rounded-xl border border-border bg-card"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </Link>
        <span className="font-heading text-xl font-bold">{periodLabel(period)}</span>
        {hasNext ? (
          <Link
            href={href(next)}
            replace
            scroll={false}
            aria-label="Další období"
            className="flex size-11 items-center justify-center rounded-xl border border-border bg-card"
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </Link>
        ) : (
          <span className="size-11" />
        )}
      </div>

      {error ? (
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">{error}</p>
      ) : recap && recap.workouts ? (
        <RecapStories
          key={periodKey(period)}
          label={periodLabel(period)}
          cards={recapCards(recap)}
          overview={<RecapOverview recap={recap} />}
        />
      ) : (
        <EmptyState title="Žádný trénink">
          Za {periodName(period)} nemáš dokončený trénink. Zkus jiné období šipkami nahoře.
        </EmptyState>
      )}
    </>
  );
}
