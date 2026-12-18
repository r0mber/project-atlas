import type { LoggedExercise, LoggedSet, Protocol } from "@/lib/schemas/protocol";
import { READINESS_SOURCE_LABEL, diffLabel } from "@/lib/readiness";
import { SET_ISSUE_LABEL, SKIP_REASON_LABEL } from "./skip";

/** Readable Czech text of a protocol, for people (and for pasting anywhere). */

const num = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 });

/** 125 -> "2:05". */
export function fmtRest(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

export const SET_KIND_LABEL: Record<LoggedSet["kind"], string> = {
  warmup: "Rozcvička",
  working: "Pracovní",
  backoff: "Back-off",
  drop: "Drop set",
  amrap: "Na max",
};

export function statusLabel(ex: LoggedExercise) {
  switch (ex.status) {
    case "done":
      return "hotovo";
    case "partial":
      return "částečně";
    case "skipped":
      return ex.skip_reason ? `vynecháno: ${SKIP_REASON_LABEL[ex.skip_reason].toLowerCase()}` : "vynecháno";
    case "replaced":
      return ex.replaced_with ? `nahrazeno: ${ex.replaced_with}` : "nahrazeno";
  }
}

/** "8 × 52,5 kg · RPE 8,5" */
export function setLabel(set: {
  reps?: number | null;
  duration_s?: number;
  weight_kg?: number | null;
  rpe?: number | null;
  skipped?: boolean;
  skip_reason?: keyof typeof SKIP_REASON_LABEL;
}) {
  if (set.skipped) {
    return set.skip_reason ? `vynecháno (${SKIP_REASON_LABEL[set.skip_reason].toLowerCase()})` : "vynecháno";
  }
  const amount = set.duration_s !== undefined ? `${set.duration_s} s` : `${set.reps ?? 0} ×`;
  const weight = set.weight_kg == null ? "vlastní váha" : `${num.format(set.weight_kg)} kg`;
  const parts = [`${amount} ${weight}`];
  if (set.rpe != null) parts.push(`RPE ${num.format(set.rpe)}`);
  return parts.join(" · ");
}

/** "pauza 2:15 (plán 2:00)" or "pauza před dalším cvikem 3:10". */
export function restLabel(restS: number | null | undefined, plannedS: number | undefined, beforeNextExercise: boolean) {
  if (restS == null) return null;
  if (beforeNextExercise) return `pauza před dalším cvikem ${fmtRest(restS)}`;
  return plannedS !== undefined ? `pauza ${fmtRest(restS)} (plán ${fmtRest(plannedS)})` : `pauza ${fmtRest(restS)}`;
}

export function dateLabel(iso: string) {
  const text = new Intl.DateTimeFormat("cs-CZ", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: "Europe/Prague",
  }).format(new Date(iso));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function timeLabel(iso: string) {
  return new Intl.DateTimeFormat("cs-CZ", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Prague" }).format(
    new Date(iso),
  );
}

export function daysSinceLabel(days: number | null) {
  if (days === null) return "první trénink v appce";
  if (days === 0) return "druhý trénink ten den";
  if (days === 1) return "1 den od minulého";
  return days < 5 ? `${days} dny od minulého` : `${days} dní od minulého`;
}

export function protocolToText(p: Protocol): string {
  const lines: string[] = [];
  lines.push(`Atlas – ${p.workout_title}`);
  lines.push(
    `${dateLabel(p.started_at)}, ${timeLabel(p.started_at)}–${timeLabel(p.finished_at)} (${p.duration_min} min), ${daysSinceLabel(p.days_since_last)}`,
  );

  const c = p.checkin;
  let checkin = `Check-in: spánek ${c.sleep}/5, energie ${c.energy}/5, svalovka ${c.soreness}/5`;
  if (c.pain) checkin += `. Bolí: ${c.pain}`;
  if (c.note) checkin += `. ${c.note}`;
  if (c.body_weight_kg !== undefined) checkin += `. Váha ${num.format(c.body_weight_kg)} kg`;
  lines.push(checkin);
  if (p.readiness) lines.push(readinessLine(p.readiness));
  lines.push("");

  p.exercises.forEach((ex, i) => {
    const tags = [ex.added ? "přidáno v posilovně" : null, ex.superset ? `supersérie ${ex.superset}` : null].filter(Boolean);
    lines.push(`${i + 1}. ${ex.name} – ${statusLabel(ex)}${tags.length ? ` (${tags.join(", ")})` : ""}`);
    if (ex.type === "cardio") {
      const parts: string[] = [];
      if (ex.duration_min != null) parts.push(`${num.format(ex.duration_min)} min`);
      if (ex.distance_km != null) parts.push(`${num.format(ex.distance_km)} km`);
      if (ex.avg_hr != null) parts.push(`průměrný tep ${ex.avg_hr}`);
      if (ex.max_hr != null) parts.push(`max. tep ${ex.max_hr}`);
      if (parts.length) lines.push(`   ${parts.join(" · ")}`);
      const rest = restLabel(ex.rest_s, undefined, true);
      if (rest) lines.push(`   ${rest}`);
    } else {
      if (ex.adjusted_sets?.length) {
        lines.push(
          `   Před tréninkem jsem si upravil: ${ex.adjusted_sets
            .map((s) => setLabel({ ...s, reps: s.reps ?? null, rpe: null }))
            .join(", ")}`,
        );
      }
      ex.sets.forEach((set, j) => {
        const last = j === ex.sets.length - 1;
        let line = `   ${SET_KIND_LABEL[set.kind]}: ${setLabel(set)}`;
        if (set.planned) line += ` (plán ${setLabel({ ...set.planned, reps: set.planned.reps ?? null })})`;
        else if (set.planned === null) line += " (navíc)";
        const rest = restLabel(set.rest_s, set.rest_planned_s, last);
        if (rest) line += ` · ${rest}`;
        if (set.records?.length) line += " · OSOBNÍ REKORD";
        if (set.issues?.length) line += ` · ${set.issues.map((i) => SET_ISSUE_LABEL[i].toLowerCase()).join(", ")}`;
        if (set.note) line += ` – ${set.note}`;
        lines.push(line);
      });
    }
    if (ex.pain) lines.push(`   Bolest: ${ex.pain}`);
    if (ex.skip_note) lines.push(`   Proč vynecháno: ${ex.skip_note}`);
    if (ex.notes) lines.push(`   Poznámka: ${ex.notes}`);
  });

  if (p.rest_summary) {
    const r = p.rest_summary;
    const parts: string[] = [];
    if (r.between_sets_avg_s !== null) parts.push(`mezi sériemi ⌀ ${fmtRest(r.between_sets_avg_s)}`);
    if (r.between_exercises_avg_s !== null) parts.push(`mezi cviky ⌀ ${fmtRest(r.between_exercises_avg_s)}`);
    parts.push(`celkem ${r.total_min} min`);
    lines.push("", `Pauzy: ${parts.join(", ")}`);
  }
  if (p.session_rpe !== null) lines.push(`Celkové RPE: ${num.format(p.session_rpe)}/10`);
  if (p.session_load != null) lines.push(`Zátěž: ${num.format(p.session_load)} AU (RPE × minuty)`);
  if (p.notes) lines.push(`Poznámka: ${p.notes}`);

  return lines.join("\n");
}

/** "Připravenost 62/100 (z check-inu), o 8 pod tvým obvyklým (70)". */
export function readinessLine(r: NonNullable<Protocol["readiness"]>) {
  let line = `Připravenost ${r.score}/100 (${READINESS_SOURCE_LABEL[r.source]})`;
  if (r.baseline !== null && r.diff_vs_baseline !== null) line += `, ${diffLabel(r.diff_vs_baseline)} (${r.baseline})`;
  return line;
}
