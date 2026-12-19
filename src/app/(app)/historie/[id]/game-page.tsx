import Link from "next/link";
import { ChevronRight, Flame } from "lucide-react";
import { BadgeMedal } from "@/components/game/badge-icon";
import { LevelRing, XpBar, fmtXp } from "@/components/game/level-ring";
import { XpCard } from "@/components/game/xp-card";
import { GroupGainsCard } from "@/components/game/group-levels";
import type { GameState, SessionGame } from "@/lib/game/engine";

const weeks = (n: number) => (n === 1 ? "týden" : n >= 2 && n <= 4 ? "týdny" : "týdnů");

/** Second page of the workout summary: how the workout went in the game (spec 19). */
export function SessionGamePage({
  state,
  game,
  latest,
  exerciseHref,
}: {
  state: GameState;
  game: SessionGame;
  latest: boolean;
  exerciseHref: (exerciseId: string) => string;
}) {
  const { level, streak } = state;
  const next = state.badges
    .filter((b) => !b.earnedAt && !b.badge.hidden && b.progress)
    .sort((a, b) => b.share - a.share)
    .slice(0, 3);

  return (
    <div className="flex flex-col gap-5">
      <XpCard game={game} latest={latest} exerciseHref={exerciseHref} />

      <GroupGainsCard gains={game.groups} />

      <Link href="/profil" className="relative flex items-center gap-4 overflow-hidden rounded-3xl bg-card p-5">
        <LevelRing level={level} size={64} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[13px] text-muted-foreground">Můj profil teď</span>
          <span className="font-heading text-lg font-bold">
            {level.title} · úroveň {level.level}
          </span>
          <span className="flex items-center gap-1 text-sm text-muted-foreground">
            <Flame className="size-4 text-[var(--gradient-end)]" aria-hidden="true" />
            Série {streak.current} {weeks(streak.current)} · tento týden {String(streak.thisWeek).replace(".", ",")}/
            {streak.target}
          </span>
          <XpBar level={level} className="mt-1" />
          <span className="text-xs text-muted-foreground">
            {fmtXp(level.totalXp)} XP celkem · do úrovně {level.level + 1} zbývá {fmtXp(level.levelSize - level.intoLevel)} XP
          </span>
        </div>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>

      <section className="flex flex-col gap-3 rounded-3xl bg-card p-5">
        <h2 className="font-heading text-lg font-bold">Vlastnosti</h2>
        <dl className="flex flex-col gap-2.5">
          {state.attributes.map((a) => (
            <div key={a.key} className="flex flex-col gap-1">
              <div className="flex justify-between gap-3 text-sm">
                <dt className="font-semibold">{a.label}</dt>
                <dd className="tabular-nums text-muted-foreground">{a.value ?? "–"}</dd>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${a.value ?? 0}%` }} />
              </div>
            </div>
          ))}
        </dl>
        {state.collecting ? <p className="text-xs text-muted-foreground">První 3 týdny se teprve sbírají data.</p> : null}
      </section>

      {next.length ? (
        <section className="flex flex-col gap-3 rounded-3xl bg-card p-5">
          <h2 className="font-heading text-lg font-bold">Nejblíž k dalšímu odznaku</h2>
          <ul className="flex flex-col gap-3">
            {next.map((b) => (
              <li key={b.badge.code} className="flex items-center gap-3">
                <BadgeMedal icon={b.badge.icon} tier={b.badge.tier} earned={false} size="sm" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-sm font-semibold">{b.badge.name}</span>
                  <span className="text-xs text-muted-foreground">{b.badge.description}</span>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${Math.round(b.share * 100)}%` }} />
                    </div>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {b.progress!.value} / {b.progress!.goal}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Link
        href="/profil"
        className="flex min-h-12 items-center justify-center gap-1 rounded-2xl bg-card text-sm font-semibold text-primary"
      >
        Celý profil a všechny odznaky
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
