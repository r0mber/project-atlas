import type { SetIssue, SkipReason } from "@/lib/schemas/protocol";

/** Why an exercise or a set was skipped. Order = order of the buttons. */
export const SKIP_REASON_LABEL: Record<SkipReason, string> = {
  time: "Nestíhám",
  fatigue: "Únava",
  pain: "Bolest / zranění",
  occupied: "Obsazeno",
  equipment: "Chybí vybavení",
  other: "Jiné",
};

/** What went wrong in a set (for the trainer: RPE 10 alone doesn't say if the rep was clean). */
export const SET_ISSUE_LABEL: Record<SetIssue, string> = {
  incomplete: "Nedotažené opakování",
  spotted: "Pomoc spottera",
  form: "Rozpadla se technika",
};
