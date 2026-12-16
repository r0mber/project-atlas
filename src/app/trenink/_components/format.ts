import { repsLabel, weightLabel } from "@/lib/format-plan";
import type { PlannedSet } from "@/lib/schemas/plan";
import type { SessionSet, SetKind } from "@/lib/workout/types";

const numberFormat = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 });

export const fmtNum = (n: number) => numberFormat.format(n);

/** "52,5" or "52.5" -> 52.5; empty -> null; garbage -> NaN. */
export function parseNum(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!t) return null;
  return Number(t);
}

/** 125 -> "2:05", 3725 -> "1:02:05". */
export function fmtClock(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

export const KIND_LABEL: Record<SetKind, string> = {
  warmup: "Rozcvička",
  working: "Pracovní",
  backoff: "Back-off",
  drop: "Drop set",
  amrap: "Na max",
};

export function plannedLabel(set: PlannedSet) {
  const parts = [`${repsLabel(set)}${set.duration_s !== undefined ? "" : " ×"} ${weightLabel(set)}`];
  if (set.rpe !== undefined) parts.push(`RPE ${fmtNum(set.rpe)}`);
  return parts.join(" · ");
}

export function loggedLabel(set: SessionSet) {
  const amount = set.durationS !== null ? `${set.durationS} s` : `${set.reps ?? 0} ×`;
  const weight = set.weightKg === null ? "vlastní váha" : `${fmtNum(set.weightKg)} kg`;
  const parts = [`${amount} ${weight}`];
  if (set.rpe !== null) parts.push(`RPE ${fmtNum(set.rpe)}`);
  return parts.join(" · ");
}
