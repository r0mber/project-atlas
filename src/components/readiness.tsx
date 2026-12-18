"use client";

import { Gauge } from "lucide-react";
import { LabelWithInfo } from "@/components/info-hint";
import {
  BASELINE_MIN,
  BASELINE_WINDOW,
  READINESS_SOURCE_LABEL,
  diffLabel,
  type ReadinessSnapshot,
} from "@/lib/readiness";

/** Short explanation behind the "i": how the score is made and what it is (not) for. */
function ReadinessInfo() {
  return (
    <>
      <p>
        Číslo 0–100 z check-inu: spánek 35 %, energie 40 %, svalovka 25 % (čím menší, tím líp). Vše na 3 = 50.
      </p>
      <p className="mt-2">
        Porovnává se jen s tvým průměrem z posledních {BASELINE_WINDOW} check-inů. Až budou hodinky, budou mít
        vlastní skóre a vlastní průměr, zdroje se nemíchají.
      </p>
      <p className="mt-2">Je to informace pro tebe a trenéra. Co s tréninkem udělat, rozhoduje trenér.</p>
    </>
  );
}

/**
 * Readiness with its source and the comparison with my usual value from the same source.
 * `count`: earlier readings of the source, shown while there are too few for an average.
 */
export function ReadinessBadge({ readiness, count }: { readiness: ReadinessSnapshot; count?: number }) {
  const { score, source, baseline, diff_vs_baseline: diff } = readiness;
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-secondary/60 p-4">
      <div className="flex items-start justify-between gap-3">
        <LabelWithInfo
          label={
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Gauge className="size-4 text-primary" aria-hidden="true" />
              Připravenost
            </span>
          }
          title="Jak se počítá připravenost?"
        >
          <ReadinessInfo />
        </LabelWithInfo>
        <div className="text-right">
          <p className="font-heading text-3xl font-bold leading-none tabular-nums">{score}</p>
          <p className="mt-1 text-xs text-muted-foreground">{READINESS_SOURCE_LABEL[source]}</p>
        </div>
      </div>

      <div className="relative h-2 rounded-full bg-background" aria-hidden="true">
        <div className="bg-brand-gradient h-2 rounded-full" style={{ width: `${score}%` }} />
        {baseline !== null ? (
          <div
            className="absolute -top-1 h-4 w-0.5 rounded-full bg-foreground"
            style={{ left: `calc(${baseline}% - 1px)` }}
          />
        ) : null}
      </div>

      <p className="text-sm text-muted-foreground">
        {baseline !== null && diff !== null ? (
          <>
            <span className="font-semibold text-foreground">{capitalize(diffLabel(diff))}</span> (průměr {baseline})
          </>
        ) : (
          `Tvůj obvyklý průměr ukážu po ${BASELINE_MIN} check-inech${count !== undefined ? ` (zatím ${count})` : ""}.`
        )}
      </p>
    </div>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
