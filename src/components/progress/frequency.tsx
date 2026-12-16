import { shortDay } from "@/lib/progress/dates";
import { fmtNum, type FrequencyStats } from "@/lib/progress/stats";
import { cn } from "@/lib/utils";

/** Headline numbers plus workouts per week for the last weeks. */
export function Frequency({ stats }: { stats: FrequencyStats }) {
  const max = Math.max(1, ...stats.weeks.map((w) => w.count));
  const weeksWord = (n: number) => (n === 1 ? "týden" : n >= 2 && n <= 4 ? "týdny" : "týdnů");

  return (
    <section className="flex flex-col gap-2.5">
      <div className="grid grid-cols-3 gap-2.5">
        <Tile label="Průměr" value={fmtNum(stats.avgPerWeek)} sub="za týden (8 týdnů)" />
        <Tile label="V řadě" value={String(stats.weekStreak)} sub={`${weeksWord(stats.weekStreak)} s tréninkem`} />
        <Tile label="Celkem" value={String(stats.total)} sub="tréninků" />
      </div>

      <div className="flex flex-col gap-2 rounded-[20px] bg-card p-4 md:p-5">
        <h2 className="text-xs font-semibold text-muted-foreground">Tréninky za týden</h2>
        <ol className="flex h-28 items-end gap-1.5" aria-label="Počet tréninků v posledních týdnech">
          {stats.weeks.map((w, i) => {
            const current = i === stats.weeks.length - 1;
            return (
              <li
                key={w.start}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                aria-label={`Týden od ${shortDay(w.start)}: ${w.count}`}
              >
                <span className="text-[11px] tabular-nums text-muted-foreground">{w.count || ""}</span>
                <span
                  className={cn(
                    "w-full rounded-t-[4px]",
                    w.count ? (current ? "bg-brand-gradient" : "bg-primary/70") : "h-0.5 bg-border",
                  )}
                  style={w.count ? { height: `${(w.count / max) * 72}%` } : undefined}
                />
              </li>
            );
          })}
        </ol>
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>{shortDay(stats.weeks[0].start)}</span>
          <span>tento týden</span>
        </div>
      </div>
    </section>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl bg-card px-3.5 py-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-heading text-[22px] font-bold tabular-nums">{value}</span>
      <span className="text-[11px] leading-tight text-muted-foreground">{sub}</span>
    </div>
  );
}
