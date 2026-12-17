import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, X } from "lucide-react";
import { fmtNum } from "@/lib/progress/stats";
import {
  change,
  fmtTonnage,
  PERIODS,
  type GroupKey,
  type PeriodKey,
  type VolumeStats as Data,
} from "@/lib/progress/volume";
import { cn } from "@/lib/utils";

type Href = (q: { obdobi?: PeriodKey; partie?: GroupKey | null }) => string;

/** Period chips, totals, lifted weight over time and per muscle group. */
export function VolumeStats({ data, focus, href }: { data: Data; focus: GroupKey | null; href: Href }) {
  const focused = focus ? data.groups.find((g) => g.group === focus) ?? null : null;

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Období" className="grid grid-cols-5 gap-1.5">
        {(Object.keys(PERIODS) as PeriodKey[]).map((p) => (
          <Link
            key={p}
            href={href({ obdobi: p })}
            replace
            scroll={false}
            aria-current={p === data.period ? "page" : undefined}
            className={cn(
              "flex h-11 items-center justify-center rounded-full px-1 text-[13px] font-semibold whitespace-nowrap",
              p === data.period ? "bg-brand-gradient text-primary-foreground" : "bg-secondary text-muted-foreground",
            )}
          >
            {PERIODS[p].label}
          </Link>
        ))}
      </nav>

      <Totals data={data} />
      <Timeline data={data} focus={focused ? focus : null} focusLabel={focused?.label ?? null} href={href} />
      <Groups data={data} focus={focused ? focus : null} href={href} />
    </div>
  );
}

function Delta({ now, before, compact }: { now: number; before: number | null; compact?: boolean }) {
  const pct = change(now, before);
  if (pct === null) return null;
  const up = pct > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums",
        pct === 0 ? "text-muted-foreground" : up ? "text-success" : "text-muted-foreground",
      )}
    >
      {pct !== 0 ? <Icon className="size-3.5" aria-hidden="true" /> : null}
      {pct > 0 ? "+" : pct < 0 ? "−" : "±"}
      {Math.abs(pct)} %{compact ? null : <span className="sr-only"> proti předchozímu období</span>}
    </span>
  );
}

function Totals({ data }: { data: Data }) {
  const { totals, previous } = data;
  const tiles = [
    { label: "Tréninky", value: fmtNum(totals.workouts), now: totals.workouts, before: previous?.workouts ?? null },
    { label: "Pracovní série", value: fmtNum(totals.sets), now: totals.sets, before: previous?.sets ?? null },
    { label: "Opakování", value: fmtNum(totals.reps), now: totals.reps, before: previous?.reps ?? null },
  ];
  const compare = PERIODS[data.period].compare;

  return (
    <section className="relative flex flex-col gap-4 overflow-hidden rounded-[20px] bg-card p-4 md:p-5">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-brand-gradient" />
      <div className="flex flex-col gap-0.5">
        <h2 className="text-xs font-semibold text-muted-foreground">Zvednuto celkem</h2>
        <div className="flex items-baseline gap-2.5">
          <span className="font-heading text-[34px] leading-tight font-bold tabular-nums text-brand-gradient">
            {fmtTonnage(totals.tonnage)}
          </span>
          <Delta now={totals.tonnage} before={previous?.tonnage ?? null} />
        </div>
        {compare && previous ? (
          <span className="text-xs text-muted-foreground">
            {previous.tonnage > 0 ? `${compare}: ${fmtTonnage(previous.tonnage)}` : `${compare}: nic`}
          </span>
        ) : null}
      </div>
      <dl className="grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="flex flex-col gap-0.5 rounded-2xl bg-secondary px-3 py-2.5">
            <dt className="text-[11px] text-muted-foreground">{t.label}</dt>
            <dd className="flex flex-col">
              <span className="font-heading text-lg font-bold tabular-nums">{t.value}</span>
              <Delta now={t.now} before={t.before} compact />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Timeline({
  data,
  focus,
  focusLabel,
  href,
}: {
  data: Data;
  focus: GroupKey | null;
  focusLabel: string | null;
  href: Href;
}) {
  const values = data.buckets.map((b) => (focus ? b.byGroup[focus] ?? 0 : b.tonnage));
  const max = Math.max(1, ...values);
  const last = values.length - 1;
  // With many bars only every n-th label fits on a phone.
  const every = values.length > 14 ? Math.ceil(values.length / 7) : values.length > 8 ? 2 : 1;
  const unit = PERIODS[data.period].unit;
  const per = unit === "day" ? "den" : unit === "week" ? "týden" : "měsíc";
  // Every bar carries its value; with too many bars for a phone only the labelled ones and the best one do.
  const best = values.indexOf(Math.max(...values));
  const showValue = (i: number) => values.length <= 14 || (last - i) % every === 0 || i === best;

  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-xs font-semibold text-muted-foreground">Zvednuto za {per}</h2>
          <span className="font-heading text-base font-bold">{focusLabel ?? "Všechny partie"}</span>
        </div>
        {focus ? (
          <Link
            href={href({ partie: null })}
            replace
            scroll={false}
            className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-secondary px-3 text-xs font-semibold text-muted-foreground"
          >
            <X className="size-3.5" aria-hidden="true" />
            Všechny partie
          </Link>
        ) : null}
      </div>
      <p className="-mt-1 text-[11px] text-muted-foreground">Nad sloupcem je hodnota v kg, „t“ jsou tuny (1 t = 1 000 kg).</p>
      <div
        role="img"
        aria-label={`Zvednuto za ${per}: ${data.buckets.map((b, i) => `${b.label} ${fmtTonnage(values[i])}`).join(", ")}`}
        className="flex flex-col gap-1.5"
      >
        <div className="relative flex h-44 items-end gap-[3px]" aria-hidden="true">
          {[20, 60].map((g) => (
            <div key={g} className="absolute inset-x-0 border-t border-border" style={{ top: `${g}%` }} />
          ))}
          {values.map((v, i) => (
            <div key={data.buckets[i].start} className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
              {showValue(i) ? (
                <span
                  className={cn(
                    "relative max-w-full text-center leading-none tracking-tight whitespace-nowrap tabular-nums",
                    values.length > 9 ? "text-[9px]" : "text-[10px]",
                    v ? (i === last ? "font-bold text-foreground" : "font-semibold text-foreground/85") : "text-muted-foreground",
                  )}
                >
                  {compactTonnage(v)}
                </span>
              ) : null}
              <span
                className={cn(
                  "relative w-full rounded-t-[4px]",
                  v ? (i === last ? "bg-brand-gradient" : "bg-primary/55") : "bg-border",
                )}
                style={{ height: v ? `${Math.max(3, (v / max) * 80)}%` : "2px" }}
              />
            </div>
          ))}
        </div>
        <div className="flex gap-[3px]" aria-hidden="true">
          {data.buckets.map((b, i) => (
            <span
              key={b.start}
              className={cn(
                "min-w-0 flex-1 overflow-visible text-center text-[10px] whitespace-nowrap",
                i === last ? "font-semibold text-foreground" : "text-muted-foreground",
              )}
            >
              {(last - i) % every === 0 ? b.label : ""}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Short value for a bar label: 850, 1,2t, 14t. */
function compactTonnage(kg: number) {
  if (kg < 1000) return String(Math.round(kg));
  const t = kg / 1000;
  return `${new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: t >= 10 ? 0 : 1 }).format(t)}t`;
}

function Groups({ data, focus, href }: { data: Data; focus: GroupKey | null; href: Href }) {
  const max = Math.max(1, ...data.groups.map((g) => g.tonnage));
  const total = data.totals.tonnage;
  const withWeight = data.groups.filter((g) => g.tonnage > 0 || (g.previous ?? 0) > 0);

  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4 md:p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-xs font-semibold text-muted-foreground">Zvednuto podle partií</h2>
        <p className="text-xs text-muted-foreground">Klepni na partii a graf nahoře ukáže jen ji.</p>
      </div>
      {withWeight.length ? (
        <ul className="flex flex-col gap-1">
          {withWeight.map((g) => {
            const active = g.group === focus;
            const share = total ? Math.round((g.tonnage / total) * 100) : 0;
            return (
              <li key={g.group}>
                <Link
                  href={href({ partie: active ? null : g.group })}
                  replace
                  scroll={false}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "-mx-2 flex min-h-14 flex-col justify-center gap-1.5 rounded-xl px-2 py-2",
                    active && "bg-secondary",
                  )}
                >
                  <span className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{g.label}</span>
                    <Delta now={g.tonnage} before={g.previous} compact />
                    <span className="w-16 text-right font-heading text-sm font-bold tabular-nums">
                      {fmtTonnage(g.tonnage)}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                      <span
                        className={cn("block h-full rounded-full", active || !focus ? "bg-brand-gradient" : "bg-primary/40")}
                        style={{ width: `${(g.tonnage / max) * 100}%` }}
                      />
                    </span>
                    <span className="shrink-0 text-right text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
                      {share} % · {g.sets} s.
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Za toto období tu zatím nic není.</p>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Zvednuto = kg × opakování u pracovních sérií. Rozcvičky, cviky s vlastní vahou a výdrže se nepočítají.
      </p>
    </section>
  );
}
