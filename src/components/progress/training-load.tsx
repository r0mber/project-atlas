"use client";

import { useState } from "react";
import { LabelWithInfo } from "@/components/info-hint";
import { shortDay } from "@/lib/progress/dates";
import type { CurrentLoad, WeekLoad } from "@/lib/progress/load";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("cs-CZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const au = (v: number) => `${nf.format(v)} AU`;
const acwrText = (v: number | null) => (v === null ? "–" : nf2.format(v));
const sessionsWord = (n: number) => (n === 1 ? "trénink" : n >= 2 && n <= 4 ? "tréninky" : "tréninků");

/**
 * Weekly training load (session RPE × minutes): weekly sums as bars, the chronic 6-week average as a line,
 * ACWR per week below. Numbers only, no judgement or colours for "risk".
 */
export function TrainingLoad({ weeks, current }: { weeks: WeekLoad[]; current: CurrentLoad }) {
  const [selected, setSelected] = useState(weeks.length - 1);
  if (!weeks.length) return null;

  const sel = weeks[Math.min(selected, weeks.length - 1)];
  const max = Math.max(1, ...weeks.flatMap((w) => [w.load_sum, w.chronic_6w ?? 0])) * 1.1;
  const n = weeks.length;
  const cx = (i: number) => ((i + 0.5) / n) * 100;
  const cy = (v: number) => 100 - (v / max) * 100;
  const line = weeks
    .map((w, i) => (w.chronic_6w === null ? null : { x: cx(i), y: cy(w.chronic_6w) }))
    .reduce<string[]>((parts, p, i, all) => {
      if (p) parts.push(`${all[i - 1] ? "L" : "M"}${p.x},${p.y}`);
      return parts;
    }, [])
    .join(" ");
  const missing = weeks.reduce((a, w) => a + w.missing_count, 0);

  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4 md:p-5">
      <LabelWithInfo
        label="Tréninková zátěž"
        title="Jak se počítá tréninková zátěž?"
        className="text-xs font-semibold text-muted-foreground"
      >
        <p>Zátěž tréninku = RPE celého tréninku × délka v minutách, v jednotkách AU (RPE 7 × 60 min = 420 AU).</p>
        <p>
          Akutní = součet za posledních 7 dní. Chronická = průměrný týden za předchozích 6 ukončených týdnů. ACWR =
          akutní / chronická; ukáže se, až budou aspoň 4 ukončené týdny dat.
        </p>
        <p>Trénink bez RPE se nepočítá. Čísla jsou podklad pro trenéra, Atlas nic nedoporučuje.</p>
      </LabelWithInfo>

      <dl className="grid grid-cols-2 gap-2">
        <Tile label="Akutní (7 dní)" value={au(current.acute_7d)} />
        <Tile label="Tento týden" value={au(current.week_to_date)} />
        <Tile
          label="Chronická"
          value={current.chronic_6w === null ? "–" : au(current.chronic_6w)}
          sub={current.chronic_6w === null ? "málo dat" : `průměr ${current.chronic_weeks} týdnů`}
        />
        <Tile
          label="ACWR"
          value={acwrText(current.acwr)}
          sub={
            current.acwr_reason === "insufficient_history"
              ? `chybí historie (${current.chronic_weeks} z 4 týdnů)`
              : current.acwr_reason === "no_chronic_load"
                ? "chronická zátěž je 0"
                : "akutní / chronická"
          }
        />
      </dl>

      <div aria-live="polite" className="flex min-h-12 items-end justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-xs text-muted-foreground">
            {sel.current ? "Tento týden" : `Týden od ${shortDay(sel.week_start)}`}
          </span>
          <span className="font-heading text-[22px] leading-tight font-bold tabular-nums">{au(sel.load_sum)}</span>
        </div>
        <span className="pb-1 text-right text-xs text-muted-foreground">
          {sel.sessions} {sessionsWord(sel.sessions)}
          {sel.missing_count ? `, ${sel.missing_count} bez RPE` : ""}
          <br />
          chronická {sel.chronic_6w === null ? "–" : au(sel.chronic_6w)} · ACWR {acwrText(sel.acwr)}
          {sel.monotony !== null ? (
            <>
              <br />
              monotonie {nf2.format(sel.monotony)} · strain {nf.format(sel.strain ?? 0)}
            </>
          ) : null}
        </span>
      </div>

      <div className="relative h-32">
        <ol className="absolute inset-0 flex items-end" aria-label="Týdenní zátěž">
          {weeks.map((w, i) => (
            <li key={w.week_start} className="flex h-full flex-1 px-[2px]">
              <button
                type="button"
                onClick={() => setSelected(i)}
                aria-pressed={i === selected}
                aria-label={`Týden od ${shortDay(w.week_start)}: ${au(w.load_sum)}, chronická ${
                  w.chronic_6w === null ? "není" : au(w.chronic_6w)
                }, ACWR ${acwrText(w.acwr)}`}
                className="flex h-full w-full items-end"
              >
                <span
                  className={cn(
                    "w-full rounded-t-[4px] transition-opacity",
                    w.load_sum ? (w.current ? "bg-brand-gradient" : "bg-primary/60") : "h-0.5 bg-border",
                    i === selected ? "opacity-100" : "opacity-75",
                    i === selected && w.load_sum ? "ring-2 ring-foreground/70" : null,
                  )}
                  style={w.load_sum ? { height: `${(w.load_sum / max) * 100}%` } : undefined}
                />
              </button>
            </li>
          ))}
        </ol>
        {line ? (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
            aria-hidden="true"
          >
            <path
              d={line}
              fill="none"
              stroke="var(--color-foreground)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex text-[10px] tabular-nums text-muted-foreground" aria-label="ACWR po týdnech">
          {weeks.map((w, i) => (
            <span key={w.week_start} className={cn("flex-1 text-center", i === selected && "font-bold text-foreground")}>
              {w.acwr === null ? "·" : nf2.format(w.acwr)}
            </span>
          ))}
        </div>
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>{shortDay(weeks[0].week_start)}</span>
          <span>ACWR po týdnech</span>
          <span>tento týden</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-primary/60" aria-hidden="true" />
          týdenní součet
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 rounded-full bg-foreground" aria-hidden="true" />
          chronický průměr (6 týdnů)
        </span>
      </div>
      {missing ? (
        <p className="text-xs text-muted-foreground">
          {missing} {sessionsWord(missing)} v grafu bez RPE, do zátěže se nepočítá. RPE doplníš u tréninku v historii.
        </p>
      ) : null}
    </section>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-2xl bg-secondary px-3.5 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-heading text-lg font-bold tabular-nums">{value}</dd>
      {sub ? <dd className="truncate text-[11px] text-muted-foreground">{sub}</dd> : null}
    </div>
  );
}
