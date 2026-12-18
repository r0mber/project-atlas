"use client";

import { useActionState, useState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { startWorkout, type StartState } from "../../actions";
import { LabelWithInfo, ScaleList } from "@/components/info-hint";
import { ReadinessBadge } from "@/components/readiness";
import { checkinReadiness, type Baseline } from "@/lib/readiness";

const SCALES = [
  {
    name: "sleep",
    label: "Spánek",
    low: "špatně",
    high: "výborně",
    info: "Jak ses vyspal minulou noc.",
    rows: [
      ["1", "skoro jsem nespal, hrozná noc"],
      ["2", "málo nebo hodně přerušovaně"],
      ["3", "normálně, nic zvláštního"],
      ["4", "dobře"],
      ["5", "výborně, odpočatý do růžova"],
    ],
  },
  {
    name: "energy",
    label: "Energie",
    low: "bez energie",
    high: "nabitý",
    info: "Jak se teď cítíš, než začneš.",
    rows: [
      ["1", "vyčerpaný, vůbec se mi nechce"],
      ["2", "unavený"],
      ["3", "běžně"],
      ["4", "svěží"],
      ["5", "nabitý, chci makat"],
    ],
  },
  {
    name: "soreness",
    label: "Svalovka",
    low: "nic",
    high: "hodně",
    info: "Bolest svalů po minulých trénincích. Tady 1 je nejlepší. Ostrou bolest (kloub, zranění) napiš níž do „Něco bolí?“.",
    rows: [
      ["1", "žádná"],
      ["2", "lehce cítím"],
      ["3", "cítím, ale nevadí"],
      ["4", "výrazná, některé pohyby nepříjemné"],
      ["5", "hodně bolí, omezuje pohyb"],
    ],
  },
] as const;

/** "How do I feel" before the workout. Goes into the protocol for the trainer. */
export function CheckInForm({
  plannedId,
  layout,
  readiness,
}: {
  plannedId: string;
  layout?: string;
  /** My usual check-in readiness and how many check-ins it comes from. */
  readiness: { baseline: Baseline | null; count: number };
}) {
  const [state, action, pending] = useActionState<StartState, FormData>(startWorkout, {});
  const [values, setValues] = useState({ sleep: 3, energy: 3, soreness: 3 });
  const score = checkinReadiness(values);
  const { baseline } = readiness;

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="planned_id" value={plannedId} />
      {layout ? <input type="hidden" name="layout" value={layout} /> : null}

      <h2 className="font-heading text-lg font-bold">Jak se cítíš?</h2>

      {SCALES.map((scale) => (
        <fieldset key={scale.name} className="flex flex-col gap-2">
          <legend className="mb-2 w-full">
            <LabelWithInfo label={scale.label} title={`Co znamená ${scale.label.toLowerCase()} 1–5?`} className="text-sm font-semibold">
              <p>{scale.info}</p>
              <ScaleList rows={scale.rows.map(([v, m]) => [v, m] as [string, string])} />
            </LabelWithInfo>
          </legend>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="relative">
                <input
                  type="radio"
                  name={scale.name}
                  value={n}
                  defaultChecked={n === 3}
                  onChange={() => setValues((v) => ({ ...v, [scale.name]: n }))}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "flex h-12 cursor-pointer items-center justify-center rounded-xl bg-secondary font-heading text-lg font-bold text-muted-foreground transition-colors",
                    "peer-checked:bg-brand-gradient peer-checked:text-primary-foreground peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50",
                  )}
                >
                  {n}
                </span>
              </label>
            ))}
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>1 {scale.low}</span>
            <span>5 {scale.high}</span>
          </div>
        </fieldset>
      ))}

      <ReadinessBadge
        readiness={{
          score,
          source: "checkin",
          baseline: baseline?.avg ?? null,
          diff_vs_baseline: baseline ? score - baseline.avg : null,
        }}
        count={readiness.count}
      />

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Něco bolí? (nepovinné)</span>
        <Input name="pain" maxLength={300} placeholder="např. trochu levé rameno" className="h-12 rounded-xl" />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Tělesná váha v kg (nepovinné)</span>
        <Input
          name="body_weight_kg"
          inputMode="decimal"
          maxLength={6}
          placeholder="např. 82,5"
          className="h-12 rounded-xl"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Poznámka (nepovinné)</span>
        <Input name="note" maxLength={500} placeholder="stres, málo jídla, nový čas…" className="h-12 rounded-xl" />
      </label>

      {state.error ? (
        <p role="alert" className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending} className="h-14 rounded-2xl text-[17px] font-bold">
        <Play aria-hidden="true" className="fill-current" />
        {pending ? "Začínám…" : "Začít trénink"}
      </Button>
    </form>
  );
}
