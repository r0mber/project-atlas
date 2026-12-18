import Link from "next/link";
import { connection } from "next/server";
import { ChevronRight, CircleCheck, Download, Play, Sparkles, Target, Timer, Trophy, X } from "lucide-react";
import { AtlasMark } from "@/components/atlas-logo";
import { Button } from "@/components/ui/button";
import { getQueue, type QueuedWorkout } from "@/lib/data/planned-workouts";
import { getActiveSession, getFinishedSessions, type FinishedSession } from "@/lib/data/workout-sessions";
import { getCatalog } from "@/lib/data/exercises";
import { getProgressSets } from "@/lib/data/progress";
import { countLabel, summarizeExercise } from "@/lib/format-plan";
import { dashboardStats, type DashboardStats } from "@/lib/progress/dashboard";
import { addMonths, daysBetween, pragueDay, todayKey } from "@/lib/progress/dates";
import { periodName } from "@/lib/progress/recap";
import { fmtNum, fmtTopSet, progressHref } from "@/lib/progress/stats";
import { cn } from "@/lib/utils";
import { removeFromQueue } from "./import/actions";
import { getGame } from "@/lib/data/game";
import { GameStrip, NeglectedLine } from "@/components/game/game-strip";
import { goalHref } from "@/components/goals/goal-card";
import { daysLeftLabel } from "@/lib/goals/evaluate";
import { getGoals, sortGoals, type GoalWithProgress } from "@/lib/data/goals";

function todayLabel() {
  const text = new Intl.DateTimeFormat("cs-CZ", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Prague",
  }).format(new Date());
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  // Render per request so the date is always today.
  await connection();
  const setsPromise = getProgressSets();
  // Goals reuse the sets loaded for the dashboard.
  const goalsPromise = setsPromise.then((s) => getGoals(s.ok ? { sets: s.value } : {}));
  const [queue, active, finished, sets, catalog, params, gameRes, goals] = await Promise.all([
    getQueue(),
    getActiveSession(),
    getFinishedSessions(400),
    setsPromise,
    getCatalog(),
    searchParams,
    getGame(),
    goalsPromise,
  ]);
  const game = gameRes.ok && gameRes.value.settings.enabled ? gameRes.value : null;
  const [next, ...rest] = queue.ok ? queue.items : [];
  const running = active.ok ? active.value : null;
  const dbError = !queue.ok ? queue.error : !active.ok ? active.error : null;
  const today = todayKey();
  const sessions = finished.ok ? finished.value : [];
  const last = sessions[0] ?? null;
  const groupOf = new Map(catalog.ok ? catalog.value.map((e) => [e.code, e.muscleGroup]) : []);
  const stats =
    sets.ok && finished.ok
      ? dashboardStats(
          sets.value,
          sessions.map((s) => pragueDay(s.startedAt)),
          (code) => groupOf.get(code),
          today,
        )
      : null;

  return (
    <>
      <header className="mb-5 flex items-end justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] text-muted-foreground">{todayLabel()}</span>
          <h1 className="flex items-center gap-2.5 font-heading text-[32px] leading-none font-bold tracking-tight md:text-4xl">
            <AtlasMark className="size-[1.1em]" />
            <span className="text-brand-gradient">Atlas</span>
          </h1>
        </div>
        <Button asChild variant="secondary" className="h-11 rounded-full px-4 font-semibold">
          <Link href="/import">
            <Download aria-hidden="true" />
            Import
          </Link>
        </Button>
      </header>

      <div className="flex flex-col gap-4">
        {dbError ? (
          <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
            {dbError}
          </p>
        ) : null}

        {params.hotovo ? (
          <p className="flex items-center gap-2.5 rounded-2xl bg-card px-4 py-3 text-sm font-medium">
            <CircleCheck className="size-5 shrink-0 text-primary" aria-hidden="true" />
            Trénink uložený. Dobrá práce!
          </p>
        ) : null}

        <RecapNudge today={today} sessions={sessions} />

        {game ? <GameStrip game={game} /> : null}
        {!gameRes.ok ? (
          <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">{gameRes.error}</p>
        ) : null}

        {running ? (
          <RunningWorkout title={running.title} />
        ) : next ? (
          <NextWorkout item={next} canStart={active.ok} queued={rest.length} lastDay={last ? pragueDay(last.startedAt) : null} today={today} />
        ) : (
          <EmptyNext />
        )}

        {goals.ok ? (
          <Goals goals={sortGoals(goals.value.filter((g) => g.status === "active"))} />
        ) : (
          <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">{goals.error}</p>
        )}

        {stats && sessions.length ? (
          <>
            <StatTiles stats={stats} />
            <MuscleGroups stats={stats} />
            {game ? <NeglectedLine game={game} /> : null}
            <Highlight stats={stats} />
          </>
        ) : null}
        {last ? <LastWorkout session={last} sets={sets.ok ? sets.value.filter((s) => s.sessionId === last.id && s.kind !== "warmup").length : null} today={today} /> : null}

        {rest.length ? (
          <section id="fronta" className="flex scroll-mt-4 flex-col gap-2.5">
            <h2 className="text-[13px] font-semibold text-muted-foreground">Ve frontě</h2>
            <ul className="flex flex-col gap-2">
              {rest.map((item) => (
                <li key={item.id} className="flex items-center gap-2 rounded-2xl bg-card py-1.5 pr-1.5 pl-4">
                  <div className="flex min-w-0 flex-1 flex-col py-1.5">
                    <span className="truncate font-semibold">{item.title}</span>
                    <span className="text-xs text-muted-foreground">{countLabel(item.workout)}</span>
                  </div>
                  <RemoveButton id={item.id} title={item.title} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}

/** How many goals Home shows; the rest live on /cile (own tab). */
const HOME_GOALS = 3;

/** Short summary of active goals (nearest deadlines first); a quiet link to add one when there are none. */
function Goals({ goals }: { goals: GoalWithProgress[] }) {
  if (!goals.length) {
    return (
      <Link href="/cile" className="flex min-h-12 items-center gap-2.5 rounded-[20px] bg-card px-4 py-3 text-sm">
        <Target className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="flex-1 text-muted-foreground">Cíle: přidej cíl domluvený s trenérem</span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    );
  }
  const shown = goals.slice(0, HOME_GOALS);
  return (
    <section className="flex flex-col gap-2.5" aria-label="Cíle">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-[17px] font-bold">
          Nejbližší cíle
        </h2>
        <Link href="/cile" className="-my-2 flex h-11 items-center gap-0.5 text-sm font-semibold text-primary">
          {goals.length > shown.length ? `Všechny (${goals.length})` : "Vše"}
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <ul className="flex flex-col divide-y divide-border rounded-[20px] bg-card">
        {shown.map((g) => (
          <li key={g.code}>
            <GoalRow goal={g} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One line per goal on Home: title, value / target, thin progress bar, days left. */
function GoalRow({ goal }: { goal: GoalWithProgress }) {
  const p = goal.progress;
  const pct = Math.round((p.fraction ?? 0) * 100);
  const days = daysLeftLabel(p.daysLeft);
  return (
    <Link href={goalHref(goal)} className="flex min-h-14 flex-col justify-center gap-1.5 px-4 py-2.5">
      <span className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{goal.title}</span>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {p.fraction !== null ? `${pct} %` : null}
          {p.fraction !== null && days ? " · " : null}
          {days}
        </span>
      </span>
      {p.fraction !== null ? (
        <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <span
            className={cn("block h-full rounded-full", p.over ? "bg-destructive" : "bg-brand-gradient")}
            style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
          />
        </span>
      ) : null}
    </Link>
  );
}

function RunningWorkout({ title }: { title: string }) {
  return (
    <section className="flex flex-col gap-3.5 rounded-[20px] border border-primary/50 bg-card p-5">
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-primary">
        <Timer className="size-4" aria-hidden="true" />
        Trénink běží
      </span>
      <h2 className="font-heading text-[30px] leading-tight font-bold">{title}</h2>
      <Button asChild className="h-14 rounded-2xl text-[17px] font-bold">
        <Link href="/trenink">
          <Play aria-hidden="true" className="fill-current" />
          Pokračovat v tréninku
        </Link>
      </Button>
    </section>
  );
}

function NextWorkout({
  item,
  canStart,
  queued,
  lastDay,
  today,
}: {
  item: QueuedWorkout;
  canStart: boolean;
  queued: number;
  lastDay: string | null;
  today: string;
}) {
  const { workout } = item;
  const shown = workout.exercises.slice(0, 4);
  const more = workout.exercises.length - shown.length;
  const since = lastDay ? daysBetween(lastDay, today) : null;
  return (
    <section className="overflow-hidden rounded-[24px] border border-border bg-card">
      <div className="h-1 bg-brand-gradient" aria-hidden="true" />
      <div className="flex flex-col gap-3.5 p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-widest text-primary">Další na řadě</span>
            <h2 className="font-heading text-[26px] leading-tight font-bold">{workout.title}</h2>
            <span className="text-sm text-muted-foreground">
              {[workout.focus, countLabel(workout), since !== null ? `minule ${daysAgo(since)}` : null]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          <RemoveButton id={item.id} title={workout.title} />
        </div>

        {workout.coach_notes ? (
          <p className="rounded-xl bg-background px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
            {workout.coach_notes}
          </p>
        ) : null}

        <ul className="flex flex-wrap gap-1.5" aria-label="Cviky">
          {shown.map((ex, i) => (
            <li
              key={i}
              className={cn(
                "rounded-full bg-muted px-3 py-1.5 text-xs",
                ex.type === "cardio" ? "text-info" : "text-foreground/85",
              )}
            >
              {ex.name} <span className="text-muted-foreground">{summarizeExercise(ex)}</span>
            </li>
          ))}
          {more > 0 ? (
            <li className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">+{more} další</li>
          ) : null}
        </ul>

        {canStart ? (
          <Button asChild className="h-14 rounded-2xl text-[17px] font-bold">
            <Link href={`/trenink/zacit/${item.id}`}>
              <Play aria-hidden="true" className="fill-current" />
              Začít trénink
            </Link>
          </Button>
        ) : (
          <Button disabled className="h-14 rounded-2xl text-[17px] font-bold">
            <Play aria-hidden="true" className="fill-current" />
            Začít trénink
          </Button>
        )}
        {queued ? (
          <Link href="#fronta" className="-my-1 flex min-h-11 items-center justify-center text-xs text-muted-foreground">
            Ve frontě {queued === 1 ? "ještě 1 trénink" : queued < 5 ? `ještě ${queued} tréninky` : `ještě ${queued} tréninků`}
          </Link>
        ) : null}
      </div>
    </section>
  );
}

function EmptyNext() {
  return (
    <section className="flex flex-col gap-3.5 rounded-[20px] border border-border bg-card p-5">
      <span className="text-xs font-semibold uppercase tracking-widest text-primary">Další trénink</span>
      <h2 className="font-heading text-[30px] leading-tight font-bold">Zatím žádný plán</h2>
      <p className="rounded-xl bg-background px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
        Nahraj trénink od trenéra přes Import. Na vyzkoušení je tam tlačítko „Vložit ukázku“.
      </p>
      <Button asChild className="h-14 rounded-2xl text-[17px] font-bold">
        <Link href="/import">
          <Download aria-hidden="true" />
          Importovat trénink
        </Link>
      </Button>
    </section>
  );
}

function RemoveButton({ id, title }: { id: string; title: string }) {
  return (
    <form action={removeFromQueue}>
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        className="size-11 rounded-full text-muted-foreground"
        aria-label={`Vyřadit z fronty: ${title}`}
      >
        <X aria-hidden="true" />
      </Button>
    </form>
  );
}

function daysAgo(days: number) {
  return days === 0 ? "dnes" : days === 1 ? "včera" : `před ${days} dny`;
}

function tonnage(kg: number) {
  return kg >= 1000 ? `${fmtNum(kg / 1000)} t` : `${Math.round(kg)} kg`;
}

function StatTiles({ stats }: { stats: DashboardStats }) {
  const diff = stats.setsThisWeek - stats.setsLastWeek;
  const n = stats.workoutsThisWeek;
  return (
    <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4" aria-label="Statistiky">
      <Tile
        label="Tento týden"
        value={`${n} ${n === 1 ? "trénink" : n >= 2 && n <= 4 ? "tréninky" : "tréninků"}`}
        note={`minulý týden ${stats.workoutsLastWeek}`}
      />
      <Tile
        label="Série tento týden"
        value={String(stats.setsThisWeek)}
        note={
          stats.setsLastWeek || stats.setsThisWeek
            ? `${diff > 0 ? "+" : ""}${diff} proti minulému`
            : "zatím nic"
        }
        good={diff > 0}
      />
      <Tile label="Zvednuto tento týden" value={tonnage(stats.tonnageThisWeek)} note="kg × opakování" />
      <Tile
        label="Rekordy tento měsíc"
        value={String(stats.recordsThisMonth)}
        icon
        note={
          stats.latestRecord
            ? `${stats.latestRecord.exercise} ${fmtTopSet(stats.latestRecord)}`
            : "první přijde brzy"
        }
      />
    </section>
  );
}

function Tile({ label, value, note, good, icon }: { label: string; value: string; note: string; good?: boolean; icon?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-[20px] bg-card px-4 py-3.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="flex items-center gap-2 font-heading text-[26px] leading-none font-bold">
        {value}
        {icon ? <Trophy className="size-5 text-primary" aria-hidden="true" /> : null}
      </span>
      <span className={cn("truncate text-xs", good ? "text-success" : "text-muted-foreground")}>{note}</span>
    </div>
  );
}

function MuscleGroups({ stats }: { stats: DashboardStats }) {
  if (!stats.groups.length) return null;
  const max = Math.max(...stats.groups.map((g) => g.sets));
  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-heading text-[17px] font-bold">Série podle partií</h2>
        <span className="text-xs text-muted-foreground">posledních {stats.groupDays} dní</span>
      </div>
      <ul className="flex flex-col gap-2.5">
        {stats.groups.map((g) => (
          <li key={g.group} className="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-2.5">
            <span className="truncate text-sm">{g.label}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <span
                className="block h-full rounded-full bg-brand-gradient"
                style={{ width: `${Math.max(4, (g.sets / max) * 100)}%` }}
              />
            </span>
            <span className="text-right font-heading text-sm font-bold tabular-nums">{g.sets}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Pracovní série bez rozcviček a vynechaných.</p>
        <Link
          href="/progres?tab=statistiky"
          className="flex h-11 shrink-0 items-center gap-0.5 text-sm font-semibold text-primary"
        >
          Statistiky
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function Highlight({ stats }: { stats: DashboardStats }) {
  const h = stats.highlight;
  if (!h) return null;
  const last = h.points[h.points.length - 1];
  const values = h.points.map((p) => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const path = h.points
    .map((p, i) => {
      const x = h.points.length === 1 ? 50 : 2 + (i / (h.points.length - 1)) * 96;
      const y = 34 - ((p.value - lo) / span) * 28;
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  const round = (v: number) => Math.round(v * 2) / 2;
  return (
    <Link href={progressHref(h, "e1rm")} className="flex flex-col gap-2 rounded-[20px] bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-heading text-[17px] font-bold">Progres</h2>
        <span className="flex items-center text-sm text-primary">
          Vše
          <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      </div>
      <span className="text-sm text-muted-foreground">{h.name} · odhad 1RM</span>
      <span className="flex items-baseline gap-2">
        <span className="font-heading text-[26px] font-bold">{fmtNum(round(last.value))} kg</span>
        {h.change !== null && Math.abs(h.change) >= 0.5 ? (
          <span className={cn("text-sm font-semibold", h.change > 0 ? "text-success" : "text-muted-foreground")}>
            {h.change > 0 ? "+" : ""}
            {fmtNum(round(h.change))} kg
          </span>
        ) : null}
      </span>
      {h.points.length > 1 ? (
        <svg viewBox="0 0 100 38" preserveAspectRatio="none" className="h-16 w-full" aria-hidden="true">
          <defs>
            <linearGradient id="dash-line" x1="0" x2="1">
              <stop offset="0" stopColor="var(--gradient-start)" />
              <stop offset="0.5" stopColor="var(--primary)" />
              <stop offset="1" stopColor="var(--gradient-end)" />
            </linearGradient>
          </defs>
          <path
            d={path}
            fill="none"
            stroke="url(#dash-line)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : null}
    </Link>
  );
}

function LastWorkout({ session, sets, today }: { session: FinishedSession; sets: number | null; today: string }) {
  const minutes = Math.round((Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 60_000);
  const since = daysBetween(pragueDay(session.startedAt), today);
  return (
    <Link href={`/historie/${session.id}`} className="flex items-center gap-3 rounded-[20px] bg-card px-4 py-3.5">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-xs text-muted-foreground">
          Poslední trénink · {daysAgo(since)}
          {minutes > 0 ? ` · ${minutes} min` : ""}
        </span>
        <span className="truncate font-semibold">{session.title}</span>
        {sets !== null ? (
          <span className="text-xs text-muted-foreground">
            {sets} {sets === 1 ? "série" : sets >= 2 && sets <= 4 ? "série" : "sérií"}
          </span>
        ) : null}
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

/** First week of a month: link to the recap of the month that just ended, if there was a workout in it. */
function RecapNudge({ today, sessions }: { today: string; sessions: FinishedSession[] }) {
  if (Number(today.slice(8, 10)) > 7) return null;
  const month = addMonths(today.slice(0, 7), -1);
  const count = sessions.filter((s) => pragueDay(s.startedAt).startsWith(month)).length;
  if (!count) return null;
  return (
    <Link
      href={`/historie/rekapitulace?obdobi=${month}`}
      className="flex min-h-16 items-center gap-3 rounded-2xl border border-primary/30 bg-card px-4 py-3"
    >
      <Sparkles className="size-5 shrink-0 text-primary" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">Tvůj {periodName({ kind: "month", month })} je hotový</span>
        <span className="text-xs text-muted-foreground">Podívej se na rekapitulaci</span>
      </div>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}
