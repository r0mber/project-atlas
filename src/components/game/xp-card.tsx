import Link from "next/link";
import { ChevronRight, Flame, Zap } from "lucide-react";
import type { SessionGame } from "@/lib/game/engine";
import { CHALLENGE_RESULT_LABEL } from "@/lib/game/challenges";
import { XP } from "@/lib/game/levels";
import { cn } from "@/lib/utils";
import { BadgeMedal } from "./badge-icon";
import { XpBar, fmtXp } from "./level-ring";

/** XP of one workout on its summary: breakdown, level bar, week, new badges and challenges. */
export function XpCard({
  game,
  latest,
  exerciseHref,
}: {
  game: SessionGame;
  latest: boolean;
  /** Where a challenge links to: its exercise on the summary, to check the sets. */
  exerciseHref?: (exerciseId: string) => string;
}) {
  const { xp, after, before } = game;
  const levelUp = after.level > before.level;
  const rows = [
    { label: game.short ? "Krátký trénink (bez základu)" : "Dokončený trénink", value: xp.base, show: true },
    { label: `${xp.setsCount} pracovních sérií × ${XP.perSet}`, value: xp.sets, show: true },
    {
      label: `Plnění plánu ${xp.adherenceShare === null ? "–" : `${Math.round(xp.adherenceShare * 100)} %`}`,
      value: xp.adherence,
      show: true,
    },
    { label: `Rekordy (${xp.recordsCount})`, value: xp.records, show: xp.records > 0 },
    { label: "Výzvy od trenéra", value: xp.challenges, show: xp.challenges > 0 },
    { label: `Týdenní série ${xp.streakWeeks} ${xp.streakWeeks === 1 ? "týden" : xp.streakWeeks < 5 ? "týdny" : "týdnů"}`, value: xp.streak, show: xp.streak > 0 },
    { label: "Odznaky", value: xp.badges, show: xp.badges > 0 },
  ].filter((r) => r.show);

  return (
    <section className="relative flex flex-col gap-4 overflow-hidden rounded-3xl bg-card p-5">
      <div className="absolute inset-x-0 top-0 h-[3px] bg-brand-gradient" aria-hidden="true" />
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-[13px] text-muted-foreground">Získáno za trénink</span>
          <span className="font-heading text-5xl leading-none font-bold">
            <span className="text-brand-gradient">+{fmtXp(xp.total)} XP</span>
          </span>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1.5 text-[13px] font-semibold text-primary">
          <Flame className="size-4" aria-hidden="true" />
          Týden {String(game.week.count).replace(".", ",")}/{game.week.target}
        </span>
      </div>

      <dl className="flex flex-col gap-1.5 text-[15px]">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{r.label}</dt>
            <dd className="font-semibold tabular-nums">{fmtXp(r.value)}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between gap-3 text-[13px]">
          <span className={cn("font-semibold", levelUp && "text-primary")}>
            {levelUp ? "Nová úroveň! " : ""}Úroveň {after.level} · {after.title}
          </span>
          <span className="text-muted-foreground tabular-nums">
            {fmtXp(after.intoLevel)} / {fmtXp(after.levelSize)} XP
          </span>
        </div>
        <XpBar level={after} />
        {latest ? (
          <Link href="/profil" className="self-start text-[13px] font-medium text-primary">
            Profil a odznaky
          </Link>
        ) : null}
      </div>

      {game.badges.length ? (
        <div className="flex flex-col gap-2.5">
          <h3 className="font-heading text-base font-bold">{game.badges.length === 1 ? "Nový odznak" : "Nové odznaky"}</h3>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {game.badges.map((b) => (
              <li key={b.code} className="flex items-center gap-3 rounded-2xl bg-secondary p-2.5">
                <span className="motion-safe:animate-[badge-pop_0.5s_ease-out]">
                  <BadgeMedal icon={b.icon} tier={b.tier} earned size="sm" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-semibold">{b.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {b.description}
                    {b.xp ? ` · +${b.xp} XP` : ""}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {game.challenges.map((c) => {
        const body = (
          <>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Zap className="size-[18px]" aria-hidden="true" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold">Výzva: {c.challenge.title}</span>
              <span className="text-xs text-muted-foreground">
                {c.exerciseName} · {CHALLENGE_RESULT_LABEL[c.result]}
                {c.xp ? ` · +${c.xp} XP` : c.result === "failed" ? ", bez ztráty XP" : ""}
              </span>
            </span>
          </>
        );
        return exerciseHref ? (
          <Link
            key={c.exerciseId}
            href={exerciseHref(c.exerciseId)}
            aria-label={`Výzva: ${c.challenge.title}. Zobrazit série cviku ${c.exerciseName}`}
            className="flex min-h-11 items-center gap-3 rounded-2xl bg-secondary p-3"
          >
            {body}
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        ) : (
          <div key={c.exerciseId} className="flex items-start gap-3 rounded-2xl bg-secondary p-3">
            {body}
          </div>
        );
      })}
    </section>
  );
}
