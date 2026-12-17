import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Flame, Settings, Zap } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { AttributeRadar } from "@/components/game/attribute-radar";
import { BadgeMedal } from "@/components/game/badge-icon";
import { LevelRing, XpBar, fmtXp } from "@/components/game/level-ring";
import { BodyWeight } from "@/components/progress/body-weight";
import { getGame } from "@/lib/data/game";
import { BodyComposition } from "@/components/progress/body-composition";
import { MeasurementEntry } from "./_components/measurement-entry";
import { getBodyMeasurements, getBodyWeights } from "@/lib/data/progress";
import { smoothWeights, trendChange, weightsByDay } from "@/lib/progress/body";
import { CHALLENGE_RESULT_LABEL } from "@/lib/game/challenges";
import { TIER_LABEL } from "@/lib/game/badges";
import { groupSetsAt } from "@/lib/game/levels";
import { pragueDay, shortDay, longDay, todayKey } from "@/lib/progress/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Profil" };

const weeks = (n: number) => (n === 1 ? "týden" : n >= 2 && n <= 4 ? "týdny" : "týdnů");

/** Level, attributes, muscle groups, badges and challenges (docs/features/19-gamifikace.md). */
export default async function ProfilePage() {
  await connection();
  const [loaded, weights, measurements] = await Promise.all([getGame(), getBodyWeights(), getBodyMeasurements()]);
  const smoothed = weights.ok && weights.value.length ? smoothWeights(weightsByDay(weights.value)) : [];
  const bodyWeight = (
    <>
      <BodyWeight
        points={smoothed}
        change30={trendChange(smoothed, 30)}
        entry={<MeasurementEntry lastKg={smoothed.at(-1)?.kg ?? null} today={todayKey()} />}
      />
      <BodyComposition measurements={measurements.ok ? measurements.value : []} />
    </>
  );
  if (!loaded.ok) {
    return (
      <>
        <PageHeader title="Profil" />
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">{loaded.error}</p>
      </>
    );
  }
  const game = loaded.value;
  if (!game.settings.enabled) {
    return (
      <>
        <PageHeader title="Profil" />
        <p className="rounded-2xl bg-card px-4 py-3 text-sm">
          Gamifikace je vypnutá. Zapnout ji jde v{" "}
          <Link href="/nastaveni" className="font-semibold text-primary">
            Nastavení
          </Link>
          .
        </p>
        <div className="mt-4 flex flex-col gap-4">{bodyWeight}</div>
      </>
    );
  }

  const { level, streak } = game;
  const maxWeek = Math.max(1, ...game.weeklyXp.map((w) => w.xp));
  const earned = game.badges.filter((b) => b.earnedAt).sort((a, b) => b.earnedAt!.localeCompare(a.earnedAt!));
  const open = game.badges.filter((b) => !b.earnedAt).sort((a, b) => b.share - a.share);
  const challenges = [...game.challenges].reverse();

  return (
    <>
      <PageHeader title="Profil" />
      <div className="flex flex-col gap-4">
        <section className="relative flex items-center gap-4 overflow-hidden rounded-3xl bg-card p-5">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-brand-gradient" aria-hidden="true" />
          <LevelRing level={level} size={76} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="font-heading text-xl font-bold">{level.title}</span>
            <span className="text-sm text-muted-foreground">
              Úroveň {level.level} · {fmtXp(level.totalXp)} XP · {game.workouts} tréninků
            </span>
            <span className="flex items-center gap-1 text-sm text-muted-foreground">
              <Flame className="size-4 text-[var(--gradient-end)]" aria-hidden="true" />
              Série {streak.current} {weeks(streak.current)} · nejdelší {streak.best}
            </span>
            <XpBar level={level} className="mt-1" />
            <span className="text-xs text-muted-foreground">
              Do úrovně {level.level + 1} zbývá {fmtXp(level.levelSize - level.intoLevel)} XP
            </span>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-3xl bg-card p-5">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-heading text-lg font-bold">XP po týdnech</h2>
            <p className="text-[13px] text-muted-foreground">
              Kolik XP jsi získal v každém týdnu (pondělí až neděle), posledních 12 týdnů. Pod sloupcem je pondělí
              týdne.
            </p>
          </div>
          <div className="flex h-36 items-end gap-1" role="img" aria-label="XP za posledních 12 týdnů">
            {game.weeklyXp.map((w, i) => {
              const last = i === game.weeklyXp.length - 1;
              return (
                <div key={w.week} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                  <span
                    className={cn(
                      "text-[10px] leading-none tabular-nums",
                      w.xp ? "font-semibold text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {w.xp}
                  </span>
                  <div
                    className={cn("w-full rounded-t-md", w.xp ? "bg-brand-gradient" : "bg-muted", last && "ring-1 ring-primary")}
                    style={{ height: `${Math.max(3, (w.xp / maxWeek) * 80)}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="-mt-1 flex gap-1" aria-hidden="true">
            {game.weeklyXp.map((w, i) => (
              <span
                key={w.week}
                className={cn(
                  "min-w-0 flex-1 text-center text-[10px] leading-tight tracking-tight tabular-nums text-muted-foreground",
                  i === game.weeklyXp.length - 1 && "font-semibold text-primary",
                )}
              >
                {weekLabel(w.week)}
              </span>
            ))}
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Celkem za 12 týdnů {fmtXp(game.weeklyXp.reduce((a, w) => a + w.xp, 0))} XP</span>
            <span>tento týden {fmtXp(game.weeklyXp.at(-1)!.xp)} XP</span>
          </div>
        </section>

        {bodyWeight}

        <section className="flex flex-col gap-2 rounded-3xl bg-card p-5">
          <h2 className="font-heading text-lg font-bold">Vlastnosti</h2>
          <p className="text-[13px] text-muted-foreground">
            Aktuální forma 0–100, může i klesat.{game.collecting ? " První 3 týdny se teprve sbírají data." : ""}
          </p>
          <AttributeRadar attributes={game.attributes} />
          <dl className="flex flex-col gap-2.5">
            {game.attributes.map((a) => (
              <div key={a.key} className="flex flex-col gap-0.5">
                <div className="flex justify-between gap-3 text-sm">
                  <dt className="font-semibold">{a.label}</dt>
                  <dd className="tabular-nums">{a.value ?? "zatím nejde spočítat"}</dd>
                </div>
                <p className="text-xs text-muted-foreground">{a.hint}</p>
              </div>
            ))}
          </dl>
        </section>

        <section className="flex flex-col gap-3 rounded-3xl bg-card p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-lg font-bold">Partie</h2>
            <span className="text-xs text-muted-foreground">úroveň · pracovní série</span>
          </div>
          <ul className="grid grid-cols-4 gap-2">
            {game.groups
              .filter((g) => !g.hidden)
              .map((g) => (
                <li
                  key={g.group}
                  className={cn(
                    "flex flex-col items-center gap-0.5 rounded-xl bg-secondary px-1 py-2.5 text-center",
                    g.neglected && !game.collecting && "border border-dashed border-warning/50",
                  )}
                  title={`Další úroveň při ${groupSetsAt(g.level + 1)} sériích`}
                >
                  <span className={cn("font-heading text-2xl font-bold", g.neglected ? "text-muted-foreground" : "text-primary")}>
                    {g.level}
                  </span>
                  <span className="text-xs">{g.label}</span>
                  <span className={cn("text-[11px]", g.neglected && !game.collecting ? "text-warning" : "text-muted-foreground")}>
                    {g.neglected && !game.collecting ? (g.daysSince === null ? "zatím nic" : `${g.daysSince} dní`) : g.sets}
                  </span>
                </li>
              ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Úroveň partie roste s pracovními sériemi (10 = 1, 90 = 3, 250 = 5) a nikdy neklesá. Čárkovaně jsou partie
            netrénované přes 10 dní nebo pod 30 % obvyklého objemu. Skrýt partie jde v Nastavení.
          </p>
        </section>

        <section className="flex flex-col gap-3 rounded-3xl bg-card p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-lg font-bold">Odznaky</h2>
            <span className="text-xs text-muted-foreground">
              {earned.length} z {game.badges.length}
            </span>
          </div>
          {game.badges.length === 0 ? (
            <p className="text-sm text-muted-foreground">Katalog odznaků je prázdný. Doplní ho trenér.</p>
          ) : null}
          <ul className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-4">
            {[...earned, ...open].map((b) => {
              const secret = b.badge.hidden && !b.earnedAt;
              return (
                <li key={b.badge.code} className="flex flex-col items-center gap-1.5 text-center">
                  <BadgeMedal icon={b.badge.icon} tier={b.badge.tier} earned={!!b.earnedAt} secret={b.badge.hidden} />
                  <span className={cn("text-xs font-semibold", !b.earnedAt && "text-muted-foreground")}>
                    {secret ? "Tajný odznak" : b.badge.name}
                  </span>
                  <span className="text-[11px] leading-snug text-muted-foreground">
                    {secret
                      ? "Splň a uvidíš"
                      : b.earnedAt
                        ? `${longDay(pragueDay(b.earnedAt))} · ${TIER_LABEL[b.badge.tier]}`
                        : b.badge.description}
                  </span>
                  {!b.earnedAt && !secret ? (
                    <span className="flex w-full max-w-24 flex-col items-center gap-0.5">
                      <span className="h-1 w-full overflow-hidden rounded-full bg-muted">
                        <span className="block h-full rounded-full bg-primary/70" style={{ width: `${Math.round(b.share * 100)}%` }} />
                      </span>
                      {b.progress ? (
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {fmtXp(b.progress.value)} / {fmtXp(b.progress.goal)}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex flex-col gap-2.5 rounded-3xl bg-card p-5">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold">
            <Zap className="size-5 text-primary" aria-hidden="true" />
            Výzvy od trenéra
          </h2>
          {challenges.length ? (
            <ul className="flex flex-col gap-2">
              {challenges.slice(0, 20).map((c) => (
                <li key={`${c.sessionId}-${c.exerciseId}`} className="flex items-baseline justify-between gap-3 text-sm">
                  <Link href={`/historie/${c.sessionId}`} className="min-w-0">
                    <span className="block truncate">{c.challenge.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {shortDay(pragueDay(c.startedAt))} · {c.exerciseName}
                    </span>
                  </Link>
                  <span className={cn("shrink-0 text-xs", c.result === "completed" ? "text-primary" : "text-muted-foreground")}>
                    {CHALLENGE_RESULT_LABEL[c.result]}
                    {c.xp ? ` +${c.xp}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Zatím žádné. Trenér je může přidat k cviku v plánu a ukážou se, až se k cviku v tréninku dostaneš.
            </p>
          )}
        </section>

        <Link href="/nastaveni#hra" className="flex min-h-12 items-center gap-2 self-start text-sm text-muted-foreground">
          <Settings className="size-4" aria-hidden="true" />
          Týdenní cíl, pauza, skryté partie
        </Link>
      </div>
    </>
  );
}

/** "15.12" for the Monday of a week (YYYY-MM-DD). */
function weekLabel(key: string) {
  const [, m, d] = key.split("-");
  return `${Number(d)}.${Number(m)}`;
}
