import { createElement } from "react";
import {
  Activity,
  Award,
  CalendarDays,
  Check,
  Dumbbell,
  Flag,
  Flame,
  Heart,
  Medal,
  MoveVertical,
  Shield,
  Star,
  Sun,
  Target,
  Timer,
  Trophy,
  Weight,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { BadgeTier } from "@/lib/game/badges";

/** Icons the coach may name in the badge catalog (plus a few aliases). Unknown names show Award. */
const ICONS: Record<string, LucideIcon> = {
  activity: Activity,
  award: Award,
  calendar: CalendarDays,
  check: Check,
  dumbbell: Dumbbell,
  flag: Flag,
  flame: Flame,
  heart: Heart,
  medal: Medal,
  star: Star,
  sun: Sun,
  target: Target,
  timer: Timer,
  trophy: Trophy,
  weight: Weight,
  zap: Zap,
  shield: Shield,
  // Names from the coach's first catalog that lucide doesn't have.
  bar: MoveVertical,
  back: Shield,
};

export const BADGE_ICON_NAMES = Object.keys(ICONS);

export function badgeIcon(name: string): LucideIcon {
  return ICONS[name] ?? Award;
}

const TIER_RING: Record<BadgeTier, string> = {
  bronze: "ring-tier-bronze/70",
  silver: "ring-tier-silver/70",
  gold: "ring-tier-gold/80",
};

/** Round badge medallion: gradient when earned, grey when not, ??? for secret ones. */
export function BadgeMedal({
  icon,
  tier,
  earned,
  secret,
  size = "md",
}: {
  icon: string;
  tier: BadgeTier;
  earned: boolean;
  secret?: boolean;
  size?: "sm" | "md";
}) {
  const box = size === "sm" ? "size-11" : "size-14";
  if (secret && !earned) {
    return (
      <span
        className={cn(box, "flex shrink-0 items-center justify-center rounded-full border border-dashed border-border bg-secondary font-heading text-sm font-bold text-muted-foreground")}
        aria-hidden="true"
      >
        ???
      </span>
    );
  }
  return (
    <span
      className={cn(
        box,
        "flex shrink-0 items-center justify-center rounded-full ring-2 ring-offset-2 ring-offset-card",
        earned ? "bg-brand-gradient text-primary-foreground" : "bg-secondary text-muted-foreground ring-border",
        earned && TIER_RING[tier],
      )}
      aria-hidden="true"
    >
      {createElement(badgeIcon(icon), { className: size === "sm" ? "size-5" : "size-6", strokeWidth: 2.2 })}
    </span>
  );
}
