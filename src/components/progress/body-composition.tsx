import { shortDay } from "@/lib/progress/dates";
import {
  compositionSeries,
  seriesChange,
  type BodyMeasurement,
  type CompositionKey,
  type WeightPoint,
} from "@/lib/progress/body";
import { fmtNum } from "@/lib/progress/stats";
import { cn } from "@/lib/utils";

const round1 = (v: number) => Math.round(v * 10) / 10;

const LATEST: { key: CompositionKey; label: string; unit: string }[] = [
  { key: "muscleKg", label: "Kosterní svaly", unit: "kg" },
  { key: "fatPct", label: "Tuk", unit: "%" },
  { key: "fatKg", label: "Tuk", unit: "kg" },
  { key: "waterKg", label: "Voda", unit: "kg" },
  { key: "bmi", label: "BMI", unit: "" },
  { key: "bmrKcal", label: "BMR", unit: "kcal" },
];

/**
 * Body composition from the watch (docs/features/23-slozeni-tela.md): latest values and the trend
 * of skeletal muscle and body fat %. Values from the watch are rough, so the trend is what counts.
 */
export function BodyComposition({ measurements }: { measurements: BodyMeasurement[] }) {
  const withComposition = measurements.filter((m) => LATEST.some((f) => m[f.key] !== null));
  const muscle = compositionSeries(measurements, "muscleKg");
  const fat = compositionSeries(measurements, "fatPct");

  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4 md:p-5">
      <h2 className="text-xs font-semibold text-muted-foreground">Složení těla (z hodinek)</h2>
      {withComposition.length ? (
        <>
          <dl className="grid grid-cols-3 gap-2">
            {LATEST.map((f) => {
              const last = [...measurements].reverse().find((m) => m[f.key] !== null);
              const v = last?.[f.key] ?? null;
              return (
                <div key={f.key} className="flex flex-col rounded-xl bg-secondary px-2.5 py-2">
                  <dt className="text-[11px] text-muted-foreground">
                    {f.label}
                    {f.unit ? ` (${f.unit})` : ""}
                  </dt>
                  <dd className="font-heading text-lg leading-tight font-bold tabular-nums">
                    {v === null ? "–" : fmtNum(f.key === "bmrKcal" ? Math.round(v) : round1(v))}
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="text-[11px] text-muted-foreground">
            Poslední měření {shortDay(withComposition.at(-1)!.day)}
          </p>
          <Trend title="Kosterní svaly" unit="kg" points={muscle} goodUp />
          <Trend title="Tělesný tuk" unit="%" points={fat} goodUp={false} />
        </>
      ) : null}
      <p className="text-xs leading-relaxed text-muted-foreground">
        {withComposition.length
          ? "Hodnoty z hodinek jsou orientační, jednotlivá čísla kolísají s vodou v těle. Důležitý je trend za několik týdnů: svaly nahoru a tuk stejně nebo dolů znamená, že nabíráš svaly, ne tuk."
          : "Zatím tu není žádné měření složení těla. Zapíšeš ho v Profilu u ranní váhy (rozbal Složení těla z hodinek), typicky jednou týdně. Hodnoty z hodinek jsou orientační, důležitý je trend."}
      </p>
    </section>
  );
}

function Trend({ title, unit, points, goodUp }: { title: string; unit: string; points: WeightPoint[]; goodUp: boolean }) {
  if (!points.length) return null;
  const last = points.at(-1)!;
  const change = seriesChange(points, 28);
  const sign = (c: number) => (c >= 0.05 ? "+" : c <= -0.05 ? "−" : "±");
  const good = change !== null && Math.abs(change) >= 0.05 && (change > 0) === goodUp;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold">
          {title}{" "}
          <span className="font-heading tabular-nums">
            {fmtNum(round1(last.kg))} {unit}
          </span>
        </h3>
        <span className={cn("text-xs tabular-nums", good ? "text-success" : "text-muted-foreground")}>
          {change !== null
            ? `${sign(change)}${fmtNum(Math.abs(round1(change)))} ${unit} za 4 týdny`
            : points.length === 1
              ? "zatím 1 měření"
              : `od ${shortDay(points[0].day)}`}
        </span>
      </div>
      {points.length >= 2 ? <Line points={points} unit={unit} /> : null}
    </div>
  );
}

function Line({ points, unit }: { points: WeightPoint[]; unit: string }) {
  const values = points.map((p) => p.kg);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  const pad = Math.max(0.3, (hi - lo) * 0.2);
  lo -= pad;
  hi += pad;
  const x = (i: number) => 3 + (i / (points.length - 1)) * 94;
  const y = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.kg)}`).join(" ");
  const keyIdx = new Set([0, points.length - 1, values.indexOf(Math.min(...values)), values.indexOf(Math.max(...values))]);
  const labelled = (i: number) => points.length <= 8 || keyIdx.has(i);
  const first = points[0];
  const last = points.at(-1)!;

  return (
    <div className="flex flex-col gap-1">
      <div
        className="relative h-24"
        role="img"
        aria-label={`Od ${shortDay(first.day)} do ${shortDay(last.day)}: z ${fmtNum(round1(first.kg))} na ${fmtNum(round1(last.kg))} ${unit}`}
      >
        {[0, 50, 100].map((g) => (
          <div key={g} className="absolute inset-x-0 border-t border-border" style={{ top: `${g}%` }} />
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <path
            d={path}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {points.map((p, i) => (
          <span
            key={p.day}
            className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary"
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
  );
}
