import type { ReactNode } from "react";
import { shortDay } from "@/lib/progress/dates";
import type { SmoothedPoint } from "@/lib/progress/body";
import { fmtNum } from "@/lib/progress/stats";
import { cn } from "@/lib/utils";

const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Body weight from check-ins and morning measurements: single readings as dots with their value, the smoothed average as a line.
 * Always rendered, so it is clear where the weight comes from even before the first reading.
 */
export function BodyWeight({
  points,
  change30,
  entry,
}: {
  points: SmoothedPoint[];
  change30: number | null;
  /** Optional form for entering today's weight (Profil). */
  entry?: ReactNode;
}) {
  const last = points.at(-1);

  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4 md:p-5">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col">
          <h2 className="text-xs font-semibold text-muted-foreground">Vývoj tělesné váhy (týdenní průměr)</h2>
          <span className="font-heading text-[26px] leading-tight font-bold tabular-nums">
            {last ? `${fmtNum(round1(last.trend))} kg` : "–"}
          </span>
        </div>
        {last ? (
          <span className="pb-1 text-right text-sm text-muted-foreground">
            {change30 !== null
              ? `${change30 >= 0.05 ? "+" : change30 <= -0.05 ? "−" : "±"}${fmtNum(Math.abs(round1(change30)))} kg za 30 dní`
              : `poslední vážení ${fmtNum(last.kg)} kg`}
          </span>
        ) : null}
      </div>
      {entry}
      {points.length >= 2 ? <Chart points={points} /> : null}
      <p className="text-xs leading-relaxed text-muted-foreground">
        {points.length >= 2
          ? "Tečky jsou jednotlivá vážení (ranní měření v Profilu i check-in před tréninkem, jeden společný trend), čára je klouzavý týdenní průměr, aby denní výkyvy neklamaly."
          : points.length === 1
            ? "Graf se ukáže od dvou vážení. Váhu zapíšeš v Profilu nebo při check-inu před tréninkem."
            : "Zatím tu není žádné vážení. Váhu zapíšeš v Profilu nebo při check-inu před tréninkem, graf se ukáže od dvou vážení."}
      </p>
    </section>
  );
}

function Chart({ points }: { points: SmoothedPoint[] }) {
  const values = points.flatMap((p) => [p.kg, p.trend]);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  const pad = Math.max(0.5, (hi - lo) * 0.15);
  lo -= pad;
  hi += pad;
  const x = (i: number) => 3 + (i / (points.length - 1)) * 94;
  const y = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.trend)}`).join(" ");
  const first = points[0];
  const last = points[points.length - 1];
  // Few readings: each one gets its value. Many: first, last, lowest and highest.
  const kgs = points.map((p) => p.kg);
  const keyIdx = new Set([0, points.length - 1, kgs.indexOf(Math.min(...kgs)), kgs.indexOf(Math.max(...kgs))]);
  const labelled = (i: number) => points.length <= 10 || keyIdx.has(i);

  return (
    <div className="flex gap-2">
      <div className="flex h-36 w-10 shrink-0 flex-col justify-between text-right text-[11px] text-muted-foreground tabular-nums">
        <span>{fmtNum(round1(hi))}</span>
        <span>{fmtNum(round1((hi + lo) / 2))}</span>
        <span>{fmtNum(round1(lo))}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div
          className="relative h-36"
          role="img"
          aria-label={`Vývoj váhy od ${shortDay(first.day)} do ${shortDay(last.day)}: průměr z ${fmtNum(round1(first.trend))} na ${fmtNum(round1(last.trend))} kg`}
        >
          {[0, 50, 100].map((g) => (
            <div key={g} className="absolute inset-x-0 border-t border-border" style={{ top: `${g}%` }} />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <defs>
              <linearGradient id="bw-line" x1="0" x2="100" y1="0" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="var(--gradient-start)" />
                <stop offset="0.5" stopColor="var(--primary)" />
                <stop offset="1" stopColor="var(--gradient-end)" />
              </linearGradient>
            </defs>
            <path
              d={path}
              fill="none"
              stroke="url(#bw-line)"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {points.map((p, i) => (
            <span
              key={p.day}
              className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground/70"
              style={{ left: `${x(i)}%`, top: `${y(p.kg)}%` }}
            />
          ))}
          {points.map((p, i) =>
            labelled(i) ? (
              <span
                key={`l-${p.day}`}
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute -translate-y-[calc(100%+6px)] text-[10px] leading-none font-semibold whitespace-nowrap tabular-nums",
                  i === points.length - 1 ? "text-foreground" : "text-foreground/75",
                  i === 0 ? "translate-x-[-4px]" : i === points.length - 1 ? "-translate-x-[calc(100%-4px)]" : "-translate-x-1/2",
                )}
                style={{ left: `${x(i)}%`, top: `${y(p.kg)}%` }}
              >
                {fmtNum(round1(p.kg))}
              </span>
            ) : null,
          )}
        </div>
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>{shortDay(first.day)}</span>
          <span>{shortDay(last.day)}</span>
        </div>
      </div>
    </div>
  );
}
