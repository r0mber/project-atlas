import { cn } from "@/lib/utils";
import type { LevelInfo } from "@/lib/game/levels";

/** Level number in a ring that fills with the brand gradient as XP of the level grows. */
export function LevelRing({ level, size = 52, className }: { level: LevelInfo; size?: number; className?: string }) {
  const share = level.levelSize ? Math.min(1, level.intoLevel / level.levelSize) : 0;
  const r = 44;
  const c = 2 * Math.PI * r;
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id="level-ring-gradient" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="var(--gradient-start)" />
            <stop offset="0.5" stopColor="var(--primary)" />
            <stop offset="1" stopColor="var(--gradient-end)" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--muted)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="url(#level-ring-gradient)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${c * share} ${c}`}
        />
      </svg>
      <span className="font-heading font-bold" style={{ fontSize: size * 0.38 }}>
        {level.level}
      </span>
    </span>
  );
}

/** XP bar of the current level. */
export function XpBar({ level, className }: { level: LevelInfo; className?: string }) {
  const pct = level.levelSize ? Math.min(100, (level.intoLevel / level.levelSize) * 100) : 0;
  return (
    <div
      className={cn("h-2 overflow-hidden rounded-full bg-muted", className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={level.levelSize}
      aria-valuenow={level.intoLevel}
      aria-label={`Úroveň ${level.level}: ${level.intoLevel} z ${level.levelSize} XP`}
    >
      <div className="h-full rounded-full bg-brand-gradient motion-safe:animate-[xp-fill_1s_ease-out]" style={{ width: `${pct}%` }} />
    </div>
  );
}

export const fmtXp = (n: number) => new Intl.NumberFormat("cs-CZ").format(Math.round(n));
