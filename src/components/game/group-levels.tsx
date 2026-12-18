import { ArrowUp } from "lucide-react";
import type { GroupGain, GroupStat } from "@/lib/game/engine";
import { GROUP_XP_PER_SET, groupTitleOf, type GroupLevelInfo } from "@/lib/game/levels";
import { cn } from "@/lib/utils";
import { fmtXp } from "./level-ring";

const sets = (n: number) => (n <= 4 ? "série" : "sérií");

/**
 * XP bar of a muscle group's level. With `from` (the level before a workout) the part gained
 * in the workout is the bright gradient and the part from before stays dim.
 */
export function GroupBar({ info, from, className }: { info: GroupLevelInfo; from?: GroupLevelInfo; className?: string }) {
  const pct = (v: number) => (info.levelSize ? Math.min(100, (v / info.levelSize) * 100) : 0);
  const after = pct(info.intoLevel);
  const before = from && from.level === info.level ? pct(from.intoLevel) : 0;
  return (
    <div
      className={cn("relative h-2 overflow-hidden rounded-full bg-muted", className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={info.levelSize}
      aria-valuenow={info.intoLevel}
      aria-label={`Úroveň ${info.level}: ${info.intoLevel} z ${info.levelSize} XP`}
    >
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-brand-gradient motion-safe:animate-[xp-fill_1s_ease-out]"
        style={{ width: `${after}%` }}
      />
      {before > 0 ? (
        <div className="absolute inset-y-0 left-0 rounded-l-full bg-black/45" style={{ width: `${before}%` }} />
      ) : null}
    </div>
  );
}

/** Level number in a small rounded square (filled once the group has a level). */
function LevelChip({ level, dim, className }: { level: number; dim?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-11 shrink-0 flex-col items-center justify-center rounded-xl leading-none",
        dim || level === 0 ? "bg-secondary text-muted-foreground" : "bg-primary/15 text-primary",
        className,
      )}
    >
      <span className="font-heading text-lg font-bold">{level}</span>
      <span className="text-[9px] font-semibold tracking-wide uppercase">úr.</span>
    </span>
  );
}

/** All muscle groups on the profile: level, rank, XP bar to the next level, rust. */
export function GroupLevelList({ groups, collecting }: { groups: GroupStat[]; collecting: boolean }) {
  return (
    <ul className="flex flex-col gap-3.5">
      {groups.map((g) => {
        const p = g.progress;
        const rusty = g.neglected && !collecting;
        const left = Math.max(1, Math.ceil((p.levelSize - p.intoLevel) / GROUP_XP_PER_SET));
        return (
          <li key={g.group} className="flex items-center gap-3">
            <LevelChip level={g.level} dim={rusty} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-sm">
                  <span className="font-semibold">{g.label}</span>
                  <span className="text-muted-foreground"> · {p.title}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {fmtXp(p.intoLevel)} / {fmtXp(p.levelSize)} XP
                </span>
              </div>
              <GroupBar info={p} />
              <span className={cn("text-xs", rusty ? "text-warning" : "text-muted-foreground")}>
                {rusty
                  ? g.daysSince === null
                    ? "Zatím netrénováno"
                    : `Rezaví: ${g.daysSince} dní bez tréninku nebo málo objemu`
                  : `Do úrovně ${g.level + 1} (${groupTitleOf(g.level + 1)}) ${left} ${sets(left)}`}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Muscle groups of one workout on the XP page of its summary: level-up notices, then XP gained per group. */
export function GroupGainsCard({ gains }: { gains: GroupGain[] }) {
  if (!gains.length) return null;
  const ups = gains.filter((g) => g.after.level > g.before.level);
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-card p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-heading text-lg font-bold">Partie v tomhle tréninku</h2>
        <p className="text-[13px] text-muted-foreground">
          Každá pracovní série dá své partii {GROUP_XP_PER_SET} XP. Úroveň partie nikdy neklesá.
        </p>
      </div>

      {ups.length ? (
        <ul className="flex flex-col gap-2">
          {ups.map((g) => {
            const newTitle = g.after.title !== g.before.title;
            return (
              <li
                key={g.group}
                className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-secondary p-3 ring-1 ring-primary/40"
              >
                <div className="absolute inset-x-0 top-0 h-[3px] bg-brand-gradient" aria-hidden="true" />
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-primary-foreground motion-safe:animate-[badge-pop_0.5s_ease-out]">
                  <ArrowUp className="size-6" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="font-heading text-lg leading-tight font-bold">
                    {g.label} <span className="text-brand-gradient">level {g.after.level}</span>
                  </span>
                  <span className="text-[13px] text-muted-foreground">
                    {newTitle ? (
                      <>
                        Nový titul <span className="font-semibold text-foreground">{g.after.title}</span>
                      </>
                    ) : (
                      <>Titul {g.after.title}</>
                    )}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}

      <ul className="flex flex-col gap-3">
        {gains.map((g) => {
          const up = g.after.level > g.before.level;
          return (
            <li key={g.group} className="flex items-center gap-3">
              <LevelChip level={g.after.level} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-sm">
                    <span className="font-semibold">{g.label}</span>
                    <span className="text-muted-foreground"> · {g.after.title}</span>
                  </span>
                  <span className={cn("shrink-0 text-sm font-semibold tabular-nums", up ? "text-primary" : "")}>
                    +{fmtXp(g.xp)} XP
                  </span>
                </div>
                <GroupBar info={g.after} from={g.before} />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {fmtXp(g.after.intoLevel)} / {fmtXp(g.after.levelSize)} XP do úrovně {g.after.level + 1}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
