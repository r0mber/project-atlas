import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getFinishedSessions } from "@/lib/data/workout-sessions";
import { dateLabel, timeLabel } from "@/lib/workout/protocol-text";

export const metadata: Metadata = { title: "Historie" };

/** Finished workouts; each opens its summary and protocol export. */
export default async function HistoryPage() {
  const sessions = await getFinishedSessions();

  return (
    <>
      <PageHeader title="Historie" />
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
                    </span>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-3xl bg-card p-6 text-sm leading-relaxed text-muted-foreground">
          Zatím žádný dokončený trénink. Po dokončení ho tady najdeš i s protokolem pro trenéra.
        </p>
      )}
    </>
  );
}
