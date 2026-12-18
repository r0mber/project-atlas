import { weekday } from "@/lib/progress/dates";
import { fmtHours, fmtTons, periodRange, type Recap } from "@/lib/progress/recap";
import { cn } from "@/lib/utils";

const nf1 = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });
const MONTHS = ["L", "Ú", "B", "D", "K", "Č", "Č", "S", "Z", "Ř", "L", "P"];
const WEEKDAYS = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];

type Delta = { text: string; tone: "up" | "down" | "flat" } | null;

function delta(now: number, before: number | undefined | null, fmt: (v: number) => string, lowerIsBetter = false): Delta {
  if (before === undefined || before === null) return null;
  const d = now - before;
  if (Math.abs(d) < 0.05) return { text: "stejně", tone: "flat" };
  const better = lowerIsBetter ? d < 0 : d > 0;
  return { text: `${d > 0 ? "+" : "−"}${fmt(Math.abs(d))}`, tone: better ? "up" : "down" };
}

/** The detailed one-page overview (variant B), shown as the last recap card. */
export function RecapOverview({ recap: r }: { recap: Recap }) {
  const p = r.previous;
  const stats: { v: string; k: string; d: Delta }[] = [
    { v: String(r.workouts), k: "tréninků", d: delta(r.workouts, p?.workouts, (v) => nf0.format(v)) },
    { v: fmtHours(r.minutes), k: "v posilovně", d: delta(r.minutes, p?.minutes, (v) => fmtHours(Math.round(v))) },
    { v: nf0.format(r.workSets), k: "pracovních sérií", d: delta(r.workSets, p?.workSets, (v) => nf0.format(v)) },
    { v: fmtTons(r.tonnage), k: "zvednuto", d: delta(r.tonnage, p?.tonnage, (v) => fmtTons(v)) },
    { v: String(r.records.length), k: "rekordů", d: null },
    {
      v: r.avgRpe !== null ? nf1.format(r.avgRpe) : "–",
      k: "průměrné RPE",
      d: r.avgRpe !== null ? delta(r.avgRpe, p?.avgRpe, (v) => nf1.format(v), true) : null,
    },
  ];
  const maxGroup = Math.max(1, ...r.groups.map((g) => g.sets));
  const highlights: { k: string; v: string }[] = [];
  for (const x of r.records.slice(0, 3)) highlights.push({ k: `${x.name} (odhad 1RM)`, v: `${nf0.format(x.after)} kg (+${nf0.format(x.after - x.before)})` });
  if (r.game?.topGroup) highlights.push({ k: r.game.topGroup.label, v: `level ${r.game.topGroup.after} · ${r.game.topGroup.title}` });
  if (r.game) highlights.push({ k: "Nové odznaky", v: r.game.badges.length ? r.game.badges.join(", ") : "žádný" });
  if (r.favorite) highlights.push({ k: "Oblíbený cvik", v: `${r.favorite.name} (${r.favorite.sessions}×)` });

  return (
    <div className="flex flex-col gap-3.5">
      <ul className="grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <li key={s.k} className="flex flex-col gap-0.5 rounded-2xl bg-card p-2.5">
            <span className="font-heading text-lg leading-tight font-bold tabular-nums">{s.v}</span>
            <span className="text-[11px] text-muted-foreground">{s.k}</span>
            {s.d ? (
              <span
                className={cn(
                  "text-[11px]",
                  s.d.tone === "up" ? "text-success" : s.d.tone === "down" ? "text-warning" : "text-muted-foreground",
                )}
              >
                {s.d.text}
              </span>
            ) : null}
          </li>
        ))}
      </ul>

      <section className="flex flex-col gap-2.5 rounded-[20px] bg-card p-4">
        <h3 className="text-sm font-semibold">{r.period.kind === "month" ? "Dny s tréninkem" : "Tréninky po měsících"}</h3>
        {r.period.kind === "month" ? <MonthGrid recap={r} /> : <YearBars counts={r.calendar} />}
      </section>

      <section className="flex flex-col gap-2 rounded-[20px] bg-card p-4">
        <h3 className="text-sm font-semibold">Série podle partií</h3>
        {r.groups.map((g) => (
          <div key={g.group} className="grid grid-cols-[84px_1fr_36px] items-center gap-2 text-xs">
            <span className="text-muted-foreground">{g.label}</span>
            <div className="h-2 rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(g.sets / maxGroup) * 100}%` }} />
            </div>
            <span className="text-right font-semibold tabular-nums">{g.sets}</span>
          </div>
        ))}
      </section>

      {highlights.length ? (
        <section className="flex flex-col rounded-[20px] border-t-[3px] border-primary bg-card px-4 pt-3.5 pb-1.5">
          <div className="flex items-baseline justify-between gap-2 pb-2">
            <h3 className="text-sm font-semibold">Rekordy a hra</h3>
            {r.game?.xp ? (
              <span className="text-[13px] font-semibold text-primary">
                +{nf0.format(r.game.xp)} XP · level{" "}
                {r.game.levelAfter > r.game.levelBefore ? `${r.game.levelBefore} → ${r.game.levelAfter}` : r.game.levelAfter}
              </span>
            ) : null}
          </div>
          {highlights.map((h) => (
            <div key={h.k} className="flex justify-between gap-3 border-t border-border py-2 text-[13px]">
              <span className="text-muted-foreground">{h.k}</span>
              <span className="text-right font-semibold">{h.v}</span>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}

function MonthGrid({ recap: r }: { recap: Recap }) {
  const offset = weekday(periodRange(r.period).from);
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {WEEKDAYS.map((d) => (
        <span key={d} className="text-center text-[10px] text-muted-foreground">
          {d}
        </span>
      ))}
      {Array.from({ length: offset }, (_, i) => (
        <span key={`e${i}`} />
      ))}
      {r.calendar.map((n, i) => (
        <span
          key={i}
          className={cn(
            "flex aspect-square items-center justify-center rounded-md text-[11px]",
            n > 1
              ? "bg-[var(--gradient-end)] font-semibold text-primary-foreground"
              : n
                ? "bg-primary font-semibold text-primary-foreground"
                : "bg-muted text-muted-foreground",
          )}
        >
          {i + 1}
        </span>
      ))}
    </div>
  );
}

function YearBars({ counts }: { counts: number[] }) {
  const max = Math.max(1, ...counts);
  return (
    <div className="flex h-32 items-end gap-1.5">
      {counts.map((n, i) => (
        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[10px] text-foreground/80 tabular-nums">{n || ""}</span>
          <div className="w-full rounded-sm bg-brand-gradient" style={{ height: `${(n / max) * 80}px`, minHeight: n ? 4 : 0 }} />
          <span className="text-[10px] text-muted-foreground">{MONTHS[i]}</span>
        </div>
      ))}
    </div>
  );
}
