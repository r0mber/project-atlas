import { compositionSeries, seriesChange, trendChange, type BodyMeasurement, type SmoothedPoint, type WeightPoint } from "@/lib/progress/body";
import { daysBetween, shortDay } from "@/lib/progress/dates";
import { fmtNum } from "@/lib/progress/stats";
import { cn } from "@/lib/utils";

const round1 = (v: number) => Math.round(v * 10) / 10;
const sign = (c: number) => (c >= 0.05 ? "+" : c <= -0.05 ? "−" : "±");
const fmtChange = (c: number, unit: string) => `${sign(c)}${fmtNum(Math.abs(round1(c)))} ${unit}`;

/**
 * Waist circumference next to the body weight trend (docs/features/26-obvod-pasu.md):
 * weight going up while the waist stays put points to muscle, a growing waist to fat.
 */
export function Waist({ measurements, weights }: { measurements: BodyMeasurement[]; weights: SmoothedPoint[] }) {
  const waist = compositionSeries(measurements, "waistCm");
  const last = waist.at(-1);

  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4 md:p-5">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col">
          <h2 className="text-xs font-semibold text-muted-foreground">Obvod pasu</h2>
          <span className="font-heading text-[26px] leading-tight font-bold tabular-nums">
            {last ? `${fmtNum(round1(last.kg))} cm` : "–"}
          </span>
        </div>
        {last ? <span className="pb-1 text-right text-sm text-muted-foreground">{shortDay(last.day)}</span> : null}
      </div>

      {last ? (
        <dl className="grid grid-cols-2 gap-2">
          {[28, 84].map((days) => {
            const c = seriesChange(waist, days);
            const w = trendChange(weights, days);
            return (
              <div key={days} className="flex flex-col rounded-xl bg-secondary px-2.5 py-2">
                <dt className="text-[11px] text-muted-foreground">Za {days / 7} týdnů</dt>
                <dd className="font-heading text-lg leading-tight font-bold tabular-nums">
                  {c === null ? "–" : fmtChange(c, "cm")}
                </dd>
                <dd className="text-[11px] text-muted-foreground tabular-nums">
                  {c === null ? "málo měření" : w === null ? "váha –" : `váha ${fmtChange(w, "kg")}`}
                </dd>
              </div>
            );
          })}
        </dl>
      ) : null}

      {waist.length >= 2 ? <Chart waist={waist} weights={weights} /> : null}

      <p className="text-xs leading-relaxed text-muted-foreground">
        {waist.length
          ? "Když váha roste a pas zůstává stejný, přibývají spíš svaly. Když roste i pas, přibývá i tuk. Pas se mění pomalu, sleduj trend za 4 až 12 týdnů."
          : "Zatím tu není žádné měření pasu. Zapíšeš ho v Profilu u ranního měření (rozbal Obvod pasu a složení těla), stačí jednou týdně."}
      </p>
    </section>
  );
}

function Chart({ waist, weights }: { waist: WeightPoint[]; weights: SmoothedPoint[] }) {
  const start = waist[0].day;
  const end = [waist.at(-1)!.day, weights.at(-1)?.day ?? start].sort().at(-1)!;
  const span = Math.max(1, daysBetween(start, end));
  const weight = weights.filter((p) => p.day >= start);
  const x = (day: string) => 3 + (daysBetween(start, day) / span) * 94;

  const scale = (values: number[], minPad: number) => {
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    const pad = Math.max(minPad, (hi - lo) * 0.2);
    lo -= pad;
    hi += pad;
    return { lo, hi, y: (v: number) => 100 - ((v - lo) / (hi - lo)) * 100 };
  };
  const ws = scale(
    waist.map((p) => p.kg),
    0.5,
  );
  const ks = weight.length ? scale(weight.map((p) => p.trend), 0.5) : null;
  const waistPath = waist.map((p, i) => `${i ? "L" : "M"}${x(p.day)},${ws.y(p.kg)}`).join(" ");
  const weightPath = ks ? weight.map((p, i) => `${i ? "L" : "M"}${x(p.day)},${ks.y(p.trend)}`).join(" ") : null;
  const labelled = (i: number) => waist.length <= 8 || i === 0 || i === waist.length - 1;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <div className="flex h-32 w-8 shrink-0 flex-col justify-between text-right text-[11px] text-primary tabular-nums">
          <span>{fmtNum(round1(ws.hi))}</span>
          <span>{fmtNum(round1(ws.lo))}</span>
        </div>
        <div
          className="relative h-32 min-w-0 flex-1"
          role="img"
          aria-label={`Pas od ${shortDay(waist[0].day)} do ${shortDay(waist.at(-1)!.day)}: z ${fmtNum(round1(waist[0].kg))} na ${fmtNum(round1(waist.at(-1)!.kg))} cm`}
        >
          {[0, 50, 100].map((g) => (
            <div key={g} className="absolute inset-x-0 border-t border-border" style={{ top: `${g}%` }} />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            {weightPath ? (
              <path
                d={weightPath}
                fill="none"
                stroke="var(--muted-foreground)"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
            <path
              d={waistPath}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {waist.map((p, i) => (
            <span key={p.day}>
              <span
                className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary"
                style={{ left: `${x(p.day)}%`, top: `${ws.y(p.kg)}%` }}
              />
              {labelled(i) ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute -translate-y-[calc(100%+6px)] text-[10px] leading-none font-semibold whitespace-nowrap tabular-nums",
                    i === waist.length - 1 ? "text-foreground" : "text-foreground/75",
                    i === 0 ? "translate-x-[-4px]" : i === waist.length - 1 ? "-translate-x-[calc(100%-4px)]" : "-translate-x-1/2",
                  )}
                  style={{ left: `${x(p.day)}%`, top: `${ws.y(p.kg)}%` }}
                >
                  {fmtNum(round1(p.kg))}
                </span>
              ) : null}
            </span>
          ))}
        </div>
        <div className="flex h-32 w-8 shrink-0 flex-col justify-between text-[11px] text-muted-foreground tabular-nums">
          {ks ? (
            <>
              <span>{fmtNum(round1(ks.hi))}</span>
              <span>{fmtNum(round1(ks.lo))}</span>
            </>
          ) : null}
        </div>
      </div>
      <div className="flex justify-between px-10 text-[11px] text-muted-foreground">
        <span>{shortDay(start)}</span>
        <span>{shortDay(end)}</span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-primary" aria-hidden="true" />
          Pas (cm, vlevo)
        </span>
        {ks ? (
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t-[1.5px] border-dashed border-muted-foreground" aria-hidden="true" />
            Váha, týdenní průměr (kg, vpravo)
          </span>
        ) : null}
      </div>
    </div>
  );
}
