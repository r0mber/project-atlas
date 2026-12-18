"use client";

import { useId, useRef, useState } from "react";
import { Trophy } from "lucide-react";
import { axisLabel, type MetricKey } from "@/lib/progress/stats";
import { cn } from "@/lib/utils";

export type ChartPoint = {
  /** Short x label, e.g. "12. 12." */
  label: string;
  value: number;
  /** Already formatted value for the readout and axis. */
  display: string;
  /** Extra line in the readout, e.g. the top set. */
  detail?: string;
  record?: boolean;
};

const PAD_X = 4; // % of width kept free left and right so edge dots are not cut

/**
 * One-series line chart. Tap or drag across it to read a workout;
 * the readout above shows the selected point (the latest one by default).
 */
export function LineChart({
  points,
  metric,
  target,
}: {
  points: ChartPoint[];
  metric: MetricKey;
  /** Goal: a dashed horizontal line with a label, e.g. "Cíl 100 kg do 31. 3." */
  target?: { value: number; label: string };
}) {
  const [selected, setSelected] = useState(points.length - 1);
  const ref = useRef<HTMLDivElement>(null);
  const gradientId = useId();

  if (!points.length) return null;

  const values = [...points.map((p) => p.value), ...(target ? [target.value] : [])];
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (lo === hi) {
    lo = lo === 0 ? 0 : lo * 0.9;
    hi = hi === 0 ? 1 : hi * 1.1;
  }
  const pad = (hi - lo) * 0.12;
  lo = Math.max(0, lo - pad);
  hi = hi + pad;

  const x = (i: number) => (points.length === 1 ? 50 : PAD_X + (i / (points.length - 1)) * (100 - 2 * PAD_X));
  const y = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join(" ");
  const area = `${path} L${x(points.length - 1)},100 L${x(0)},100 Z`;

  const current = points[Math.min(selected, points.length - 1)];
  const sel = Math.min(selected, points.length - 1);

  function pick(clientX: number) {
    const box = ref.current?.getBoundingClientRect();
    if (!box || points.length < 2) return;
    const pct = ((clientX - box.left) / box.width) * 100;
    const i = Math.round(((pct - PAD_X) / (100 - 2 * PAD_X)) * (points.length - 1));
    setSelected(Math.max(0, Math.min(points.length - 1, i)));
  }

  const ticks = [hi, (hi + lo) / 2, lo];

  return (
    <div className="flex flex-col gap-3">
      <div aria-live="polite" className="flex min-h-12 items-end justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-xs text-muted-foreground">{current.label}</span>
          <span className="flex items-center gap-1.5 font-heading text-[26px] leading-tight font-bold">
            {current.display}
            {current.record ? <Trophy className="size-5 text-primary" aria-label="osobní rekord" /> : null}
          </span>
        </div>
        {current.detail ? <span className="pb-1 text-right text-sm text-muted-foreground">{current.detail}</span> : null}
      </div>

      <div className="flex gap-2">
        <div className="flex h-44 w-11 shrink-0 flex-col justify-between text-right text-[11px] text-muted-foreground tabular-nums">
          {ticks.map((t, i) => (
            <span key={i} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {axisLabel(metric, t)}
            </span>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div
            ref={ref}
            role="img"
            aria-label={`Graf, ${points.length} tréninků, poslední ${points[points.length - 1].display}`}
            className="relative h-44 touch-pan-y select-none"
            onPointerDown={(e) => pick(e.clientX)}
            onPointerMove={(e) => (e.buttons || e.pointerType === "mouse" ? pick(e.clientX) : undefined)}
          >
            {/* recessive grid */}
            {[0, 50, 100].map((g) => (
              <div key={g} className="absolute inset-x-0 border-t border-border" style={{ top: `${g}%` }} />
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
              <defs>
                <linearGradient id={`${gradientId}-line`} x1="0" x2="100" y1="0" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor="var(--gradient-start)" />
                  <stop offset="0.5" stopColor="var(--primary)" />
                  <stop offset="1" stopColor="var(--gradient-end)" />
                </linearGradient>
                <linearGradient id={`${gradientId}-area`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="var(--primary)" stopOpacity="0.22" />
                  <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {points.length > 1 ? (
                <>
                  <path d={area} fill={`url(#${gradientId}-area)`} />
                  <path
                    d={path}
                    fill="none"
                    stroke={`url(#${gradientId}-line)`}
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              ) : null}
            </svg>
            {target ? (
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-success/80"
                style={{ top: `${y(target.value)}%` }}
              >
                <span
                  className={cn(
                    "absolute right-0 rounded bg-background/80 px-1 text-[11px] font-semibold text-success",
                    y(target.value) < 12 ? "top-0.5" : "-top-5",
                  )}
                >
                  {target.label}
                </span>
              </div>
            ) : null}
            {/* crosshair */}
            <div
              className="pointer-events-none absolute inset-y-0 border-l border-dashed border-muted-foreground/50"
              style={{ left: `${x(sel)}%` }}
            />
            {points.map((p, i) => (
              <span
                key={i}
                className={cn(
                  "pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background",
                  i === sel ? "size-3.5 bg-foreground" : p.record ? "bg-primary" : "bg-muted-foreground",
                )}
                style={{ left: `${x(i)}%`, top: `${y(p.value)}%` }}
              />
            ))}
          </div>
          <div className="flex justify-between text-[11px] text-muted-foreground">
            <span>{points[0].label}</span>
            {points.length > 1 ? <span>{points[points.length - 1].label}</span> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
