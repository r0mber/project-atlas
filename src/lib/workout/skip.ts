import type { SkipReason } from "@/lib/schemas/protocol";

/** Why an exercise or a set was skipped. Order = order of the buttons. */
export const SKIP_REASON_LABEL: Record<SkipReason, string> = {
  time: "Nestíhám",
  fatigue: "Únava",
  pain: "Bolest / zranění",
  occupied: "Obsazeno",
  equipment: "Chybí vybavení",
  other: "Jiné",
};
