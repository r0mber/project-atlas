import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { WorkoutDay } from "@/lib/data/progress";
import { addMonths, daysInMonth, monthLabel, pragueDay, shortDay, weekday } from "@/lib/progress/dates";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];

/** Month grid (Monday first); a workout day opens its summary. Month switches via ?mesic=YYYY-MM. */
export function WorkoutCalendar({
  month,
  today,
  workouts,
  firstMonth,
}: {
  month: string;
  today: string;
  workouts: WorkoutDay[];
  firstMonth: string;
}) {
  const byDay = new Map<string, WorkoutDay[]>();
  for (const w of workouts) {
    const d = pragueDay(w.startedAt);
    byDay.set(d, [...(byDay.get(d) ?? []), w]);
  }

  const total = daysInMonth(month);
  const offset = weekday(`${month}-01`);
  const cells: (string | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: total }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];
  const inMonth = workouts.filter((w) => pragueDay(w.startedAt).startsWith(month)).length;

  const prev = addMonths(month, -1);
  const next = addMonths(month, 1);
  const thisMonth = today.slice(0, 7);
  const canPrev = prev >= firstMonth;
  const canNext = next <= thisMonth;

  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4 md:p-5">
      <div className="flex items-center justify-between gap-2">
        <MonthLink month={prev} enabled={canPrev} label="Předchozí měsíc">
          <ChevronLeft className="size-5" aria-hidden="true" />
        </MonthLink>
        <div className="flex flex-col items-center">
          <h2 className="font-heading text-lg font-bold">{monthLabel(month)}</h2>
          <span className="text-xs text-muted-foreground">
            {inMonth} {inMonth === 1 ? "trénink" : inMonth >= 2 && inMonth <= 4 ? "tréninky" : "tréninků"}
          </span>
        </div>
        <MonthLink month={next} enabled={canNext} label="Další měsíc">
          <ChevronRight className="size-5" aria-hidden="true" />
        </MonthLink>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} className="pb-1 text-[11px] font-medium text-muted-foreground">
            {d}
          </span>
        ))}
        {cells.map((day, i) => {
          if (!day) return <span key={`e${i}`} />;
          const list = byDay.get(day);
          const n = Number(day.slice(8));
          const isToday = day === today;
          const base = "mx-auto flex size-11 items-center justify-center rounded-full text-sm tabular-nums";
          if (!list) {
            return (
              <span
                key={day}
                className={cn(base, day > today ? "text-muted-foreground/40" : "text-muted-foreground", isToday && "ring-1 ring-primary")}
              >
                {n}
              </span>
            );
          }
          return (
            <Link
              key={day}
              href={`/historie/${list[list.length - 1].id}`}
              aria-label={`${shortDay(day)}: ${list.map((w) => w.title).join(", ")}`}
              className={cn(base, "relative bg-brand-gradient font-bold text-primary-foreground", isToday && "ring-2 ring-foreground")}
            >
              {n}
              {list.length > 1 ? (
                <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-foreground text-[10px] text-background">
                  {list.length}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function MonthLink({
  month,
  enabled,
  label,
  children,
}: {
  month: string;
  enabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const cls = "flex size-11 items-center justify-center rounded-full bg-secondary";
  if (!enabled) {
    return (
      <span aria-hidden="true" className={cn(cls, "opacity-30")}>
        {children}
      </span>
    );
  }
  return (
    <Link href={`/historie?mesic=${month}`} replace scroll={false} aria-label={label} className={cls}>
      {children}
    </Link>
  );
}
