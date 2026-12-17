import Link from "next/link";
import { Clock, Flame } from "lucide-react";
import type { GameState } from "@/lib/game/engine";
import { cn } from "@/lib/utils";
import { LevelRing, XpBar, fmtXp } from "./level-ring";

const weeks = (n: number) => (n === 1 ? "týden" : n >= 2 && n <= 4 ? "týdny" : "týdnů");

/** Level, XP bar, weekly streak and this week's target on the dashboard. Opens the profile. */
export function GameStrip({ game }: { game: GameState }) {
  const { level, streak } = game;
  const dots = Array.from({ length: streak.target }, (_, i) => streak.thisWeek >= i + 1 ? "full" : streak.thisWeek > i ? "half" : "empty");
  return (
    <Link href="/profil" className="flex items-center gap-3.5 rounded-[20px] bg-card p-4" aria-label={`Profil: úroveň ${level.level}, ${level.title}`}>
      <LevelRing level={level} />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-2 text-sm">
          <span className="truncate font-semibold">
            Úroveň {level.level} · {level.title}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {fmtXp(level.intoLevel)} / {fmtXp(level.levelSize)} XP
          </span>
        </span>
        <XpBar level={level} />
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Flame className={cn("size-4", streak.current ? "text-[var(--gradient-end)]" : "")} aria-hidden="true" />
            {streak.current ? `${streak.current} ${weeks(streak.current)} v řadě` : "Série začíná"}
          </span>
          <span className="flex items-center gap-1.5">
            {streak.pausedThisWeek ? "Tento týden pauza" : "Tento týden"}
            {streak.pausedThisWeek
              ? null
              : dots.map((d, i) => (
                  <span
                    key={i}
                    className={cn(
                      "size-2.5 rounded-full",
                      d === "full" ? "bg-primary" : d === "half" ? "bg-primary/45" : "border-[1.5px] border-muted-foreground/60",
                    )}
                    aria-hidden="true"
                  />
                ))}
            <span className="sr-only">
              {String(streak.thisWeek).replace(".", ",")} z {streak.target} tréninků
            </span>
          </span>
        </span>
      </span>
    </Link>
  );
}

/** Muscle groups not trained lately, one line (dashboard). */
export function NeglectedLine({ game }: { game: GameState }) {
  if (game.collecting) return null;
  const list = game.groups.filter((g) => g.neglected && !g.hidden);
  if (!list.length) return null;
  return (
    <p className="flex items-center gap-2 rounded-2xl bg-warning/10 px-4 py-2.5 text-[13px] text-warning">
      <Clock className="size-4 shrink-0" aria-hidden="true" />
      Zanedbáno: {list.map((g) => `${g.label} ${g.daysSince === null ? "zatím nic" : `${g.daysSince} dní`}`).join(", ")}
    </p>
  );
}
