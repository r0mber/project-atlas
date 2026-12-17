import { History } from "lucide-react";
import { daysBetween, pragueDay } from "@/lib/progress/dates";
import type { LastSet, LastTime } from "@/lib/workout/last-time";
import { fmtNum, KIND_LABEL } from "./format";

/** "dnes", "včera", "před 3 dny", "před 12 dny" (+ date when older than a week). */
function whenLabel(startedAt: string, todayIso: string) {
  const day = pragueDay(startedAt);
  const days = daysBetween(day, pragueDay(todayIso));
  const label = days <= 0 ? "dnes" : days === 1 ? "včera" : `před ${days} dny`;
  if (days < 7) return label;
  const [, m, d] = day.split("-");
  return `${label} (${Number(d)}. ${Number(m)}.)`;
}

function setLabel(set: LastSet) {
  const amount = set.durationS !== null ? `${set.durationS} s` : `${set.reps ?? 0}×`;
  const weight = set.weightKg === null ? "" : ` ${fmtNum(set.weightKg)} kg`;
  return `${amount}${weight}`;
}

/**
 * What was done on this exercise last time, so there is something to beat.
 * `now` is the start of the running workout (stable on server and client).
 */
export function LastTimeCard({ last, now }: { last: LastTime | undefined; now: string }) {
  if (!last) {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-background px-3 py-2.5 text-sm text-muted-foreground">
        <History className="size-4 shrink-0" aria-hidden="true" />
        Tenhle cvik děláš poprvé.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-background px-3 py-2.5">
      <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        <History className="size-4 shrink-0" aria-hidden="true" />
        Minule · {whenLabel(last.startedAt, now)}
      </span>
      {last.type === "strength" ? (
        <ul className="flex flex-wrap gap-1.5">
          {last.sets.map((set, i) => (
            <li
              key={i}
              className="flex items-baseline gap-1.5 rounded-lg bg-secondary px-2.5 py-1.5 text-sm font-semibold tabular-nums"
            >
              {set.kind !== "working" ? (
                <span className="text-xs font-medium text-muted-foreground">{KIND_LABEL[set.kind]}</span>
              ) : null}
              {setLabel(set)}
              {set.rpe !== null ? (
                <span className="text-xs font-medium text-muted-foreground">RPE {fmtNum(set.rpe)}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-sm font-semibold tabular-nums">
          {[
            last.durationMin !== null ? `${fmtNum(last.durationMin)} min` : null,
            last.distanceKm !== null ? `${fmtNum(last.distanceKm)} km` : null,
            last.avgHr !== null ? `tep ${last.avgHr}` : null,
          ]
            .filter(Boolean)
            .join(" · ") || "bez zapsaných hodnot"}
        </span>
      )}
    </div>
  );
}
