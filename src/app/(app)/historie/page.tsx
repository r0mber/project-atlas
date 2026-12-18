import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Sparkles, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { WorkoutCalendar } from "@/components/progress/calendar";
import { Frequency } from "@/components/progress/frequency";
import { getWorkoutDays } from "@/lib/data/progress";
import { getFinishedSessions } from "@/lib/data/workout-sessions";
import { monthOf, pragueDay, todayKey } from "@/lib/progress/dates";
import { frequencyStats } from "@/lib/progress/stats";
import { dateLabel, timeLabel } from "@/lib/workout/protocol-text";
import { EmptyState } from "@/components/atlas-logo";

export const metadata: Metadata = { title: "Historie" };

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Calendar, weekly frequency and the list of finished workouts (each opens its summary). */
export default async function HistoryPage({ searchParams }: PageProps<"/historie">) {
  const [sessions, days, query] = await Promise.all([getFinishedSessions(), getWorkoutDays(), searchParams]);
  const today = todayKey();
  const workouts = days.ok ? days.value : [];
  const firstMonth = workouts.length ? monthOf(pragueDay(workouts[0].startedAt)) : monthOf(today);
  const asked = typeof query.mesic === "string" && MONTH.test(query.mesic) ? query.mesic : null;
  const month = asked && asked >= firstMonth && asked <= monthOf(today) ? asked : monthOf(today);

  return (
    <>
      <PageHeader title="Historie" />
      {query.smazano ? (
        <p className="mb-4 flex items-center gap-2.5 rounded-2xl bg-card px-4 py-3 text-sm font-medium">
          <Trash2 className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          Trénink smazaný.
        </p>
      ) : null}
      {days.ok && workouts.length ? (
        <div className="mb-6 flex flex-col gap-4">
          <Link
            href="/historie/rekapitulace"
            className="flex min-h-16 items-center gap-3 rounded-2xl border border-primary/30 bg-card px-4 py-3"
          >
            <Sparkles className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">Rekapitulace</span>
              <span className="text-xs text-muted-foreground">Tvůj měsíc a rok v číslech</span>
            </div>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
          <WorkoutCalendar month={month} today={today} workouts={workouts} firstMonth={firstMonth} />
          <Frequency stats={frequencyStats(workouts.map((w) => pragueDay(w.startedAt)), today)} />
        </div>
      ) : null}
      {sessions.ok && sessions.value.length ? (
        <h2 className="mb-2.5 text-[13px] font-semibold text-muted-foreground">Dokončené tréninky</h2>
      ) : null}
      {!sessions.ok ? (
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {sessions.error}
        </p>
      ) : sessions.value.length ? (
        <ul className="flex flex-col gap-2">
          {sessions.value.map((s) => {
            const minutes = Math.max(0, Math.round((Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 60000));
            return (
              <li key={s.id}>
                <Link href={`/historie/${s.id}`} className="flex min-h-16 items-center gap-3 rounded-2xl bg-card px-4 py-3">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{s.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {dateLabel(s.startedAt)}, {timeLabel(s.startedAt)} · {minutes} min
                      {s.sessionRpe !== null ? ` · ${Math.round(s.sessionRpe * minutes)} AU` : " · bez RPE"}
                    </span>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="Zatím žádný trénink">
          Po dokončení ho tady najdeš i s protokolem pro trenéra.
        </EmptyState>
      )}
    </>
  );
}
