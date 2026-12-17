import { MUSCLE_GROUPS, type CatalogExercise, type MuscleGroup } from "@/lib/exercises/catalog";
import { addDays, daysBetween, pragueDay, weekStart } from "@/lib/progress/dates";
import { estimate1rm } from "@/lib/progress/stats";
import { sessionExerciseKey } from "@/lib/workout/last-time";
import { plannedSet, restTimeline, setsOf } from "@/lib/workout/logic";
import { addToBook, recordsOf, type RecordBook } from "@/lib/workout/records";
import type { SessionExercise, WorkoutSession } from "@/lib/workout/types";
import { ruleMet, ruleProgress, ruleShare, type Badge, type Metrics } from "./badges";
import { evaluateChallenge, type ChallengeOutcome } from "./challenges";
import { FULL_MIN, FULL_SETS, XP, groupLevelOf, levelOf, type GroupLevelInfo, type LevelInfo } from "./levels";

/**
 * The whole game, computed from the workout history (spec docs/features/19-gamifikace.md).
 * Pure: the same history always gives the same XP, level, streak, attributes and badges,
 * so edits, deletions and formula changes re-score everything.
 */

export type GameSettings = { weeklyTarget: number; enabled: boolean; hiddenGroups: string[] };

export type GameInput = {
  /** Finished workouts, oldest first. */
  sessions: WorkoutSession[];
  catalog: CatalogExercise[];
  settings: GameSettings;
  /** Mondays (YYYY-MM-DD) of weeks marked as a pause. */
  pauses: string[];
  badges: Badge[];
  /** Today (Prague day key). */
  today: string;
};

export type XpBreakdown = {
  base: number;
  sets: number;
  setsCount: number;
  adherence: number;
  /** 0–1, null when nothing was planned. */
  adherenceShare: number | null;
  records: number;
  recordsCount: number;
  challenges: number;
  streak: number;
  /** Streak length in weeks the week bonus was for. */
  streakWeeks: number;
  badges: number;
  total: number;
};

/** What one workout did for a muscle group. */
export type GroupGain = {
  group: MuscleGroup;
  label: string;
  /** Work sets of the group in this workout (full-body exercises split into thirds). */
  sets: number;
  /** Group XP gained in this workout. */
  xp: number;
  before: GroupLevelInfo;
  after: GroupLevelInfo;
};

export type SessionGame = {
  sessionId: string;
  startedAt: string;
  xp: XpBreakdown;
  before: LevelInfo;
  after: LevelInfo;
  badges: Badge[];
  challenges: ChallengeOutcome[];
  /** Muscle groups trained in this workout (not the hidden ones), most XP first. */
  groups: GroupGain[];
  week: { start: string; count: number; target: number };
  /** Short workout (under 20 min or 6 work sets): no base XP, counts as half a workout for the week. */
  short: boolean;
};

export type AttributeKey = "sila" | "kondice" | "konzistence" | "disciplina" | "symetrie" | "technika";

export type Attribute = { key: AttributeKey; label: string; value: number | null; hint: string };

export type GroupStat = {
  group: MuscleGroup;
  label: string;
  sets: number;
  level: number;
  progress: GroupLevelInfo;
  daysSince: number | null;
  neglected: boolean;
  hidden: boolean;
};

export type BadgeStatus = {
  badge: Badge;
  earnedAt: string | null;
  sessionId: string | null;
  /** 0–1 */
  share: number;
  progress: { value: number; goal: number } | null;
};

export type GameState = {
  settings: GameSettings;
  level: LevelInfo;
  sessions: Map<string, SessionGame>;
  streak: { current: number; best: number; thisWeek: number; target: number; pausedThisWeek: boolean };
  pauses: string[];
  attributes: Attribute[];
  /** First 3 weeks the attributes are still settling. */
  collecting: boolean;
  groups: GroupStat[];
  badges: BadgeStatus[];
  challenges: (ChallengeOutcome & { sessionId: string; startedAt: string })[];
  /** XP per week (Monday → XP), oldest first, last 12 weeks. */
  weeklyXp: { week: string; xp: number }[];
  workouts: number;
};

export const TRACKED_GROUPS: MuscleGroup[] = ["chest", "back", "shoulders", "arms", "legs", "glutes", "core", "cardio"];

export const ATTRIBUTE_LABEL: Record<AttributeKey, string> = {
  sila: "Síla",
  kondice: "Kondice",
  konzistence: "Konzistence",
  disciplina: "Disciplína",
  symetrie: "Symetrie",
  technika: "Technika",
};

const NEUTRAL_SKIPS = new Set(["pain", "occupied", "equipment"]);
const NEGLECT_DAYS = 10;
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
const pragueTime = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Prague", hour: "2-digit", minute: "2-digit", hour12: false });

type ExInfo = { key: string; group: MuscleGroup | null; isCardio: boolean };

export function computeGame(input: GameInput): GameState {
  const { sessions, catalog, settings, badges } = input;
  const target = Math.max(1, Math.min(5, settings.weeklyTarget));
  const pauses = new Set(input.pauses);
  const byCode = new Map(catalog.map((e) => [e.code, e]));
  const hiddenGroups = new Set(settings.hiddenGroups);

  const exInfo = (ex: SessionExercise): ExInfo => {
    const key = sessionExerciseKey(ex, catalog);
    const cat = byCode.get(key);
    const isCardio = ex.plan.type === "cardio";
    return { key, group: isCardio ? "cardio" : (cat?.muscleGroup ?? null), isCardio };
  };

  // Week state: Monday → effective workouts (short ones count half).
  const weekCount = new Map<string, number>();
  const fulfilled = (week: string) => (weekCount.get(week) ?? 0) >= target;
  /** Fulfilled weeks in a row ending with `week` (pause weeks are skipped, not counted). */
  const streakEnding = (week: string, first: string) => {
    let n = 0;
    for (let w = week; w >= first; w = addDays(w, -7)) {
      if (pauses.has(w)) continue;
      if (!fulfilled(w)) break;
      n++;
    }
    return n;
  };

  const book: RecordBook = {};
  const exerciseSessions = new Map<string, number>();
  const m: Metrics = {
    workoutsTotal: 0,
    bestStreak: 0,
    level: 1,
    e1rm: new Map(),
    lifts: new Map(),
    maxHold: new Map(),
    groupSets: new Map(),
    tonnage: 0,
    groupTonnage: new Map(),
    recordsTotal: 0,
    bestAdherenceRun: 0,
    challengesCompleted: 0,
    cardioMinutes: 0,
    cleanSets: 0,
    longestGap: 0,
    startTimes: [],
    bodyWeightKg: null,
  };
  let adherenceRun = 0;
  const earned = new Map<string, { at: string; sessionId: string }>();
  const out = new Map<string, SessionGame>();
  const challenges: GameState["challenges"] = [];
  const fullDays = new Set<string>();
  // Per session numbers kept for the attributes.
  const perSession: {
    day: string;
    adherence: number | null;
    work: number;
    clean: number;
    endurance: number; // cardio min + hold s / 60
    groupSets: Map<MuscleGroup, number>;
  }[] = [];
  const e1rmBySession: { day: string; key: string; e1rm: number }[] = [];

  let totalXp = 0;
  let prevDay: string | null = null;
  const firstWeek = sessions.length ? weekStart(pragueDay(sessions[0].startedAt)) : null;

  for (const session of sessions) {
    const day = pragueDay(session.startedAt);
    const week = weekStart(day);
    const durationMin = (Date.parse(session.finishedAt ?? session.startedAt) - Date.parse(session.startedAt)) / 60000;
    const rests = restTimeline(session.exercises, session.sets);
    const restsS = new Map([...rests].map(([id, r]) => [id, r.restS]));

    let setsCount = 0;
    let planned = 0;
    let done = 0;
    let clean = 0;
    let work = 0;
    let endurance = 0;
    const groupSets = new Map<MuscleGroup, number>();
    const addGroup = (g: MuscleGroup | null, n: number) => {
      if (!g || n <= 0) return;
      const parts: MuscleGroup[] = g === "full_body" ? ["legs", "back", "core"] : [g];
      for (const p of parts) groupSets.set(p, (groupSets.get(p) ?? 0) + n / parts.length);
    };
    const recordExercises = new Set<string>();
    let recordsHere = 0;

    const infos = new Map(session.exercises.map((ex) => [ex.id, exInfo(ex)]));

    for (const ex of session.exercises) {
      const info = infos.get(ex.id)!;
      // Plan adherence (exercises added in the gym are not in the plan).
      if (!ex.added) {
        const plannedHere = ex.plan.type === "cardio" ? 1 : ex.plan.sets.filter((s) => s.kind !== "warmup").length;
        if (ex.skipped) {
          if (!NEUTRAL_SKIPS.has(ex.skipReason ?? "")) planned += plannedHere;
        } else if (ex.plan.type === "cardio") {
          planned += 1;
          if (ex.cardio.doneAt) done += 1;
        } else {
          const logged = setsOf(session.sets, ex.id);
          ex.plan.sets.forEach((ps, i) => {
            if (ps.kind === "warmup") return;
            const s = logged.find((l) => l.plannedIndex === i);
            if (s?.skipped && NEUTRAL_SKIPS.has(s.skipReason ?? "")) return;
            planned += 1;
            if (s && !s.skipped) done += 1;
          });
        }
      }

      if (ex.skipped) continue;
      if (info.isCardio) {
        const min = ex.cardio.doneAt ? (ex.cardio.durationMin ?? 0) : 0;
        if (min > 0) {
          setsCount += Math.floor(min / XP.cardioMinPerSet);
          m.cardioMinutes += min;
          endurance += min;
          addGroup("cardio", min / XP.cardioMinPerSet);
        }
        continue;
      }
      for (const s of setsOf(session.sets, ex.id)) {
        if (s.skipped || s.kind === "warmup") continue;
        if (!((s.reps ?? 0) > 0 || (s.durationS ?? 0) > 0)) continue;
        setsCount += 1;
        work += 1;
        if (!s.issues.length) clean += 1;
        addGroup(info.group, 1);
        const kg = s.weightKg ?? 0;
        if (s.durationS && !s.reps) {
          endurance += s.durationS / 60;
          m.maxHold.set(info.key, Math.max(m.maxHold.get(info.key) ?? 0, s.durationS));
        }
        if (s.reps) {
          const list = m.lifts.get(info.key) ?? [];
          list.push([s.reps, kg]);
          m.lifts.set(info.key, list);
          if (kg > 0) {
            m.tonnage += kg * s.reps;
            if (info.group) m.groupTonnage.set(info.group, (m.groupTonnage.get(info.group) ?? 0) + kg * s.reps);
            const e = estimate1rm(kg, s.reps);
            if (e !== null) {
              if (e > (m.e1rm.get(info.key) ?? 0)) m.e1rm.set(info.key, e);
              e1rmBySession.push({ day, key: info.key, e1rm: e });
            }
          }
        }
      }
    }

    // Records, in the order the sets were done, against the workouts before and the sets before.
    const sorted = [...session.sets].sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    const before = new Set(Object.keys(book));
    for (const s of sorted) {
      const ex = session.exercises.find((e) => e.id === s.exerciseId);
      const info = infos.get(s.exerciseId);
      if (!ex || !info || s.skipped || ex.skipped) continue;
      if (before.has(info.key)) {
        const found = recordsOf(book[info.key], s);
        if (found.length) {
          recordsHere += 1;
          // XP only from the 4th workout of the exercise and when the set stayed within planned RPE + 1.
          const p = plannedSet(ex, s.plannedIndex);
          const withinPlan = !(p?.rpe && s.rpe !== null && s.rpe > p.rpe + 1);
          if ((exerciseSessions.get(info.key) ?? 0) >= XP.recordFromWorkout - 1 && withinPlan) recordExercises.add(info.key);
        }
      }
      addToBook(book, info.key, s);
    }
    for (const key of new Set([...infos.values()].map((i) => i.key))) {
      exerciseSessions.set(key, (exerciseSessions.get(key) ?? 0) + 1);
    }
    m.recordsTotal += recordsHere;

    // Challenges.
    const outcomes: ChallengeOutcome[] = [];
    for (const ex of session.exercises) {
      const o = evaluateChallenge(ex, session.sets, { final: true, restsS });
      if (o) {
        outcomes.push(o);
        challenges.push({ ...o, sessionId: session.id, startedAt: session.startedAt });
        if (o.result === "completed") m.challengesCompleted += 1;
      }
    }

    // XP.
    const short = durationMin < FULL_MIN || setsCount < FULL_SETS;
    const base = !short && !fullDays.has(day) ? XP.base : 0;
    if (!short) fullDays.add(day);
    const adherenceShare = planned > 0 ? Math.min(1, done / planned) : null;
    const xp: XpBreakdown = {
      base,
      setsCount,
      sets: XP.perSet * Math.min(XP.maxSets, setsCount),
      adherenceShare,
      adherence: Math.floor(XP.adherence * (adherenceShare ?? 1)),
      recordsCount: Math.min(XP.maxRecords, recordExercises.size),
      records: XP.perRecord * Math.min(XP.maxRecords, recordExercises.size),
      challenges: outcomes.reduce((s, o) => s + o.xp, 0),
      streak: 0,
      streakWeeks: 0,
      badges: 0,
      total: 0,
    };

    // Week and streak bonus: the workout that makes the week reach the target.
    const wasFulfilled = fulfilled(week);
    weekCount.set(week, (weekCount.get(week) ?? 0) + (short ? 0.5 : 1));
    if (!wasFulfilled && fulfilled(week) && !pauses.has(week)) {
      xp.streakWeeks = streakEnding(week, firstWeek!);
      xp.streak = Math.min(XP.maxStreak, XP.perStreakWeek * xp.streakWeeks);
    }

    // Cumulative metrics for badges.
    m.workoutsTotal += 1;
    m.bestStreak = Math.max(m.bestStreak, streakEnding(week, firstWeek!));
    adherenceRun = adherenceShare === 1 ? adherenceRun + 1 : 0;
    m.bestAdherenceRun = Math.max(m.bestAdherenceRun, adherenceRun);
    m.cleanSets += clean;
    const groupGains: GroupGain[] = [];
    for (const [g, n] of groupSets) {
      const was = m.groupSets.get(g) ?? 0;
      m.groupSets.set(g, was + n);
      if (!TRACKED_GROUPS.includes(g) || hiddenGroups.has(g)) continue;
      const before = groupLevelOf(was);
      const after = groupLevelOf(was + n);
      groupGains.push({ group: g, label: MUSCLE_GROUPS[g], sets: n, xp: after.xp - before.xp, before, after });
    }
    groupGains.sort((a, b) => b.xp - a.xp);
    if (prevDay) m.longestGap = Math.max(m.longestGap, daysBetween(prevDay, day));
    prevDay = day;
    m.startTimes.push(pragueTime.format(new Date(session.startedAt)));
    const bw = session.checkin.body_weight_kg;
    if (bw) m.bodyWeightKg = bw;

    const levelBefore = levelOf(totalXp);
    const subtotal = xp.base + xp.sets + xp.adherence + xp.records + xp.challenges + xp.streak;
    m.level = levelOf(totalXp + subtotal).level;
    const newBadges: Badge[] = [];
    for (const b of badges) {
      if (earned.has(b.code) || !ruleMet(b.rule, m)) continue;
      earned.set(b.code, { at: session.startedAt, sessionId: session.id });
      newBadges.push(b);
    }
    xp.badges = newBadges.reduce((s, b) => s + b.xp, 0);
    xp.total = subtotal + xp.badges;
    totalXp += xp.total;
    m.level = levelOf(totalXp).level;

    out.set(session.id, {
      sessionId: session.id,
      startedAt: session.startedAt,
      xp,
      before: levelBefore,
      after: levelOf(totalXp),
      badges: newBadges,
      challenges: outcomes,
      groups: groupGains,
      week: { start: week, count: weekCount.get(week)!, target },
      short,
    });
    perSession.push({ day, adherence: adherenceShare, work, clean, endurance, groupSets });
  }

  // Streak now: the running week counts once it is fulfilled, until then it doesn't break anything.
  const today = input.today;
  const thisWeek = weekStart(today);
  let current = 0;
  let best = 0;
  if (firstWeek) {
    const lastFull = fulfilled(thisWeek) || pauses.has(thisWeek) ? thisWeek : addDays(thisWeek, -7);
    current = lastFull >= firstWeek ? streakEnding(lastFull, firstWeek) : 0;
    let run = 0;
    for (let w = firstWeek; w <= thisWeek; w = addDays(w, 7)) {
      if (pauses.has(w)) continue;
      if (fulfilled(w)) best = Math.max(best, ++run);
      else if (w !== thisWeek) run = 0;
    }
  }

  // Attributes.
  const collecting = !sessions.length || daysBetween(pragueDay(sessions[0].startedAt), today) < 21;
  const last10 = perSession.slice(-10);
  const attributes: Attribute[] = [];

  // Síla: best e1RM last 8 weeks vs the 8 weeks before, exercises done at least 3×.
  const since8 = addDays(today, -56);
  const since16 = addDays(today, -112);
  const changes: number[] = [];
  for (const [key, count] of exerciseSessions) {
    if (count < 3) continue;
    const recent = e1rmBySession.filter((e) => e.key === key && e.day > since8).map((e) => e.e1rm);
    const earlier = e1rmBySession.filter((e) => e.key === key && e.day > since16 && e.day <= since8).map((e) => e.e1rm);
    if (recent.length && earlier.length) changes.push(Math.max(...recent) / Math.max(...earlier) - 1);
  }
  attributes.push({
    key: "sila",
    label: ATTRIBUTE_LABEL.sila,
    value: changes.length ? clamp(50 + (changes.reduce((a, b) => a + b, 0) / changes.length) * 500) : null,
    hint: "Změna nejlepšího odhadu 1RM za 8 týdnů proti 8 týdnům předtím. Beze změny 50, +10 % = 100.",
  });

  // Kondice: cardio minutes + holds per week over the last 4 weeks, 90 min a week = 100.
  const since4 = addDays(today, -28);
  const endurance = perSession.filter((p) => p.day > since4).reduce((s, p) => s + p.endurance, 0);
  attributes.push({
    key: "kondice",
    label: ATTRIBUTE_LABEL.kondice,
    value: sessions.length ? clamp((endurance / 4 / 90) * 100) : null,
    hint: "Minuty kardia a výdrží za týden (průměr 4 týdnů). 90 min týdně = 100.",
  });

  // Konzistence: fulfilled weeks of the last 12 (pauses left out, the running week only once fulfilled).
  let considered = 0;
  let hit = 0;
  if (firstWeek) {
    const start = fulfilled(thisWeek) ? thisWeek : addDays(thisWeek, -7);
    for (let w = start, i = 0; i < 12 && w >= firstWeek; w = addDays(w, -7), i++) {
      if (pauses.has(w)) continue;
      considered += 1;
      if (fulfilled(w)) hit += 1;
    }
  }
  attributes.push({
    key: "konzistence",
    label: ATTRIBUTE_LABEL.konzistence,
    value: considered ? clamp((hit / considered) * 100) : null,
    hint: `Podíl týdnů se splněným cílem (${target} tréninky) za posledních 12 týdnů. Pauzy se nepočítají.`,
  });

  const adh = last10.map((p) => p.adherence).filter((a): a is number => a !== null);
  attributes.push({
    key: "disciplina",
    label: ATTRIBUTE_LABEL.disciplina,
    value: adh.length ? clamp((adh.reduce((a, b) => a + b, 0) / adh.length) * 100) : null,
    hint: "Průměrné plnění plánu za posledních 10 tréninků. Vynechání kvůli bolesti nebo obsazení se nepočítá.",
  });

  // Groups and Symetrie.
    const groups: GroupStat[] = TRACKED_GROUPS.map((g) => {
    const total = perSession.reduce((s, p) => s + (p.groupSets.get(g) ?? 0), 0);
    const lastDay = [...perSession].reverse().find((p) => (p.groupSets.get(g) ?? 0) > 0)?.day ?? null;
    const recent = perSession.filter((p) => p.day > since4).reduce((s, p) => s + (p.groupSets.get(g) ?? 0), 0);
    const since12 = addDays(today, -84);
    const avg4 = perSession.filter((p) => p.day > since12).reduce((s, p) => s + (p.groupSets.get(g) ?? 0), 0) / 3;
    const daysSince = lastDay ? daysBetween(lastDay, today) : null;
    const neglected = daysSince === null || daysSince > NEGLECT_DAYS || (avg4 > 0 && recent < 0.3 * avg4);
    return {
      group: g,
      label: MUSCLE_GROUPS[g],
      sets: Math.floor(total + 1e-6),
      level: groupLevelOf(total).level,
      progress: groupLevelOf(total),
      daysSince,
      neglected,
      hidden: hiddenGroups.has(g),
    };
  });
  const watched = groups.filter((g) => !g.hidden);
  attributes.push({
    key: "symetrie",
    label: ATTRIBUTE_LABEL.symetrie,
    value: sessions.length && watched.length ? clamp((watched.filter((g) => !g.neglected).length / watched.length) * 100) : null,
    hint: `Podíl sledovaných partií, které nejsou zanedbané (trénované za posledních ${NEGLECT_DAYS} dní a s aspoň 30 % obvyklého objemu).`,
  });

  const work = last10.reduce((s, p) => s + p.work, 0);
  attributes.push({
    key: "technika",
    label: ATTRIBUTE_LABEL.technika,
    value: work ? clamp((last10.reduce((s, p) => s + p.clean, 0) / work) * 100) : null,
    hint: "Podíl pracovních sérií bez problému (technika, dopomoc, nedokončené opakování) za posledních 10 tréninků.",
  });

  // Badges as of now.
  const badgeStatus: BadgeStatus[] = badges.map((b) => {
    const e = earned.get(b.code);
    return {
      badge: b,
      earnedAt: e?.at ?? null,
      sessionId: e?.sessionId ?? null,
      share: e ? 1 : ruleShare(b.rule, m),
      progress: ruleProgress(b.rule, m),
    };
  });

  // XP per week, last 12 weeks.
  const weekly = new Map<string, number>();
  for (const g of out.values()) {
    const w = weekStart(pragueDay(g.startedAt));
    weekly.set(w, (weekly.get(w) ?? 0) + g.xp.total);
  }
  const weeklyXp: GameState["weeklyXp"] = [];
  for (let i = 11; i >= 0; i--) {
    const w = addDays(thisWeek, -7 * i);
    weeklyXp.push({ week: w, xp: weekly.get(w) ?? 0 });
  }

  return {
    settings: { ...settings, weeklyTarget: target },
    level: levelOf(totalXp),
    sessions: out,
    streak: {
      current,
      best,
      thisWeek: weekCount.get(thisWeek) ?? 0,
      target,
      pausedThisWeek: pauses.has(thisWeek),
    },
    pauses: [...pauses].sort(),
    attributes,
    collecting,
    groups,
    badges: badgeStatus,
    challenges,
    weeklyXp,
    workouts: sessions.length,
  };
}

/** The `game` block of a workout's protocol; undefined when the game is off or the workout unknown. */
export function protocolGame(state: GameState | null, sessionId: string) {
  const g = state?.settings.enabled ? state.sessions.get(sessionId) : undefined;
  if (!g) return undefined;
  return {
    xp: g.xp.total,
    level: g.after.level,
    title: g.after.title,
    total_xp: g.after.totalXp,
    streak_weeks: g.xp.streakWeeks,
    badges: g.badges.map((b) => ({ code: b.code, name: b.name })),
    muscle_groups: g.groups.map((x) => ({
      group: x.group,
      label: x.label,
      xp: x.xp,
      level: x.after.level,
      title: x.after.title,
      level_up: x.after.level > x.before.level,
    })),
  };
}
