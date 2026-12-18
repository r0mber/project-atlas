import type { GameState } from "@/lib/game/engine";
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/exercises/catalog";
import { addMonths, daysBetween, daysInMonth, monthLabel, pragueDay, weekStart } from "./dates";
import { estimate1rm, type ProgressSet } from "./stats";

/** Monthly and yearly recap (US43). Pure, usable on server and client. */

export type Period = { kind: "month"; month: string } | { kind: "year"; year: string };

export type RecapSession = { id: string; title: string; startedAt: string; finishedAt: string };

/** Groups the recap compares (full body is split, cardio has no sets). */
export const RECAP_GROUPS: MuscleGroup[] = ["back", "chest", "legs", "shoulders", "arms", "core", "glutes"];

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const YEAR = /^\d{4}$/;

/** "2026-11" → month, "2026" → year, anything else → null. */
export function parsePeriod(value: unknown): Period | null {
  if (typeof value !== "string") return null;
  if (MONTH.test(value)) return { kind: "month", month: value };
  if (YEAR.test(value)) return { kind: "year", year: value };
  return null;
}

export const periodKey = (p: Period) => (p.kind === "month" ? p.month : p.year);

/** First and last day (inclusive). */
export function periodRange(p: Period): { from: string; to: string } {
  if (p.kind === "year") return { from: `${p.year}-01-01`, to: `${p.year}-12-31` };
  return { from: `${p.month}-01`, to: `${p.month}-${String(daysInMonth(p.month)).padStart(2, "0")}` };
}

export function previousPeriod(p: Period): Period {
  return p.kind === "month" ? { kind: "month", month: addMonths(p.month, -1) } : { kind: "year", year: String(Number(p.year) - 1) };
}

export function nextPeriod(p: Period): Period {
  return p.kind === "month" ? { kind: "month", month: addMonths(p.month, 1) } : { kind: "year", year: String(Number(p.year) + 1) };
}

export const periodLabel = (p: Period) => (p.kind === "month" ? monthLabel(p.month) : `Rok ${p.year}`);

/** "listopad" / "rok 2026" for sentences. */
export function periodName(p: Period) {
  if (p.kind === "year") return `rok ${p.year}`;
  const [y, m] = p.month.split("-").map(Number);
  return new Intl.DateTimeFormat("cs-CZ", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}

/** Which period to open by default: the last finished month in the first week of a month, otherwise this one. */
export function defaultPeriod(today: string): Period {
  const month = today.slice(0, 7);
  return Number(today.slice(8, 10)) <= 7 ? { kind: "month", month: addMonths(month, -1) } : { kind: "month", month };
}

export type RecordGain = { name: string; before: number; after: number };
export type GroupSets = { group: MuscleGroup; label: string; sets: number };

export type Recap = {
  period: Period;
  /** Period already over (otherwise "so far"). */
  finished: boolean;
  workouts: number;
  minutes: number;
  workSets: number;
  tonnage: number;
  avgRpe: number | null;
  /** Same numbers for the previous period, null when there was no workout. */
  previous: { workouts: number; minutes: number; workSets: number; tonnage: number; avgRpe: number | null } | null;
  /** Longest break between workouts inside the period, in days. */
  longestGap: number | null;
  weeksActive: number;
  weeksTotal: number;
  /** Month: workouts per day of month (1-based index). Year: workouts per month (Jan = 0). */
  calendar: number[];
  records: RecordGain[];
  groups: GroupSets[];
  favorite: { name: string; sessions: number } | null;
  bestDay: { day: string; title: string; sets: number } | null;
  game: {
    xp: number;
    levelBefore: number;
    levelAfter: number;
    titleBefore: string;
    titleAfter: string;
    badges: string[];
    /** Group with the biggest level gain. */
    topGroup: { label: string; before: number; after: number; title: string } | null;
    /** Average plan adherence 0–1, null when nothing was planned. */
    adherence: number | null;
  } | null;
};

const isWork = (s: ProgressSet) => s.kind !== "warmup";
const inRange = (day: string, r: { from: string; to: string }) => day >= r.from && day <= r.to;
const minutesOf = (s: RecapSession) => Math.max(0, Math.round((Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 60000));

function totals(sessions: RecapSession[], sets: ProgressSet[]) {
  const work = sets.filter(isWork);
  const rpes = work.map((s) => s.rpe).filter((v): v is number => typeof v === "number" && v > 0);
  return {
    workouts: sessions.length,
    minutes: sessions.reduce((a, s) => a + minutesOf(s), 0),
    workSets: work.length,
    tonnage: work.reduce((a, s) => a + (s.weightKg ?? 0) * (s.reps ?? 0), 0),
    avgRpe: rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : null,
  };
}

export function buildRecap(input: {
  period: Period;
  sessions: RecapSession[];
  sets: ProgressSet[];
  groupOf: (code: string) => MuscleGroup | undefined;
  game: GameState | null;
  today: string;
}): Recap {
  const { period, groupOf, game, today } = input;
  const range = periodRange(period);
  const prevRange = periodRange(previousPeriod(period));
  const dayOf = (iso: string) => pragueDay(iso);

  const sessions = input.sessions.filter((s) => inRange(dayOf(s.startedAt), range));
  const sets = input.sets.filter((s) => inRange(dayOf(s.startedAt), range));
  const prevSessions = input.sessions.filter((s) => inRange(dayOf(s.startedAt), prevRange));
  const now = totals(sessions, sets);
  const previous = prevSessions.length
    ? totals(prevSessions, input.sets.filter((s) => inRange(dayOf(s.startedAt), prevRange)))
    : null;

  const days = [...new Set(sessions.map((s) => dayOf(s.startedAt)))].sort();
  let longestGap: number | null = null;
  for (let i = 1; i < days.length; i++) longestGap = Math.max(longestGap ?? 0, daysBetween(days[i - 1], days[i]) - 1);

  const lastDay = range.to < today ? range.to : today;
  const weeks = new Set(days.map(weekStart));
  const weeksTotal = Math.max(1, Math.floor(daysBetween(weekStart(range.from), weekStart(lastDay)) / 7) + 1);

  const calendar =
    period.kind === "month" ? Array.from({ length: daysInMonth(period.month) }, () => 0) : Array.from({ length: 12 }, () => 0);
  for (const s of sessions) {
    const d = dayOf(s.startedAt);
    if (period.kind === "month") calendar[Number(d.slice(8, 10)) - 1]++;
    else calendar[Number(d.slice(5, 7)) - 1]++;
  }

  // Records: exercises whose best e1RM in the period beats everything before it.
  const before = new Map<string, number>();
  const during = new Map<string, { name: string; best: number }>();
  for (const s of input.sets) {
    if (!isWork(s)) continue;
    const e = estimate1rm(s.weightKg ?? 0, s.reps ?? 0);
    if (e === null) continue;
    const d = dayOf(s.startedAt);
    if (d < range.from) before.set(s.key, Math.max(before.get(s.key) ?? 0, e));
    else if (d <= range.to) {
      const cur = during.get(s.key);
      if (!cur || e > cur.best) during.set(s.key, { name: s.exercise, best: e });
    }
  }
  const records: RecordGain[] = [];
  for (const [key, d] of during) {
    const b = before.get(key);
    if (b !== undefined && d.best > b + 0.01) records.push({ name: d.name, before: b, after: d.best });
  }
  records.sort((a, b) => b.after - b.before - (a.after - a.before));

  const groupSets = new Map<MuscleGroup, number>();
  const exerciseSessions = new Map<string, { name: string; ids: Set<string> }>();
  for (const s of sets) {
    if (!isWork(s)) continue;
    const g = s.code ? groupOf(s.code) : undefined;
    if (g === "full_body") for (const part of ["legs", "back", "core"] as const) groupSets.set(part, (groupSets.get(part) ?? 0) + 1 / 3);
    else if (g) groupSets.set(g, (groupSets.get(g) ?? 0) + 1);
    const e = exerciseSessions.get(s.key) ?? { name: s.exercise, ids: new Set<string>() };
    e.ids.add(s.sessionId);
    exerciseSessions.set(s.key, e);
  }
  const hidden = new Set(game?.settings.hiddenGroups ?? []);
  const groups = RECAP_GROUPS.filter((g) => !hidden.has(g))
    .map((g) => ({ group: g, label: MUSCLE_GROUPS[g], sets: Math.round(groupSets.get(g) ?? 0) }))
    .sort((a, b) => b.sets - a.sets);
  const fav = [...exerciseSessions.values()].sort((a, b) => b.ids.size - a.ids.size)[0];

  const setsBySession = new Map<string, number>();
  for (const s of sets) if (isWork(s)) setsBySession.set(s.sessionId, (setsBySession.get(s.sessionId) ?? 0) + 1);
  const best = [...sessions].sort((a, b) => (setsBySession.get(b.id) ?? 0) - (setsBySession.get(a.id) ?? 0))[0];

  let gameRecap: Recap["game"] = null;
  if (game?.settings.enabled) {
    const played = sessions.map((s) => game.sessions.get(s.id)).filter((g) => g !== undefined);
    if (played.length) {
      const first = played[0];
      const last = played[played.length - 1];
      const groupLevels = new Map<string, { label: string; before: number; after: number; title: string }>();
      for (const g of played.flatMap((p) => p.groups)) {
        const cur = groupLevels.get(g.group);
        if (cur) groupLevels.set(g.group, { ...cur, after: g.after.level, title: g.after.title });
        else groupLevels.set(g.group, { label: g.label, before: g.before.level, after: g.after.level, title: g.after.title });
      }
      const topGroup = [...groupLevels.values()].sort((a, b) => b.after - b.before - (a.after - a.before) || b.after - a.after)[0] ?? null;
      const shares = played.map((p) => p.xp.adherenceShare).filter((v): v is number => v !== null);
      gameRecap = {
        xp: played.reduce((a, p) => a + p.xp.total, 0),
        levelBefore: first.before.level,
        levelAfter: last.after.level,
        titleBefore: first.before.title,
        titleAfter: last.after.title,
        badges: played.flatMap((p) => p.badges.map((b) => b.name)),
        topGroup,
        adherence: shares.length ? shares.reduce((a, b) => a + b, 0) / shares.length : null,
      };
    }
  }

  return {
    period,
    finished: range.to < today,
    ...now,
    previous,
    longestGap,
    weeksActive: weeks.size,
    weeksTotal,
    calendar,
    records,
    groups,
    favorite: fav ? { name: fav.name, sessions: fav.ids.size } : null,
    bestDay: best ? { day: dayOf(best.startedAt), title: best.title, sets: setsBySession.get(best.id) ?? 0 } : null,
    game: gameRecap,
  };
}

/** A friendly comparison for the lifted total. */
export function tonnageComparison(kg: number): string | null {
  const fmt = (v: number) => new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 }).format(v);
  if (kg >= 150_000) return `${fmt(kg / 150_000)} × plejtvák obrovský`;
  if (kg >= 6_000) return `${fmt(kg / 6_000)} × slon africký`;
  if (kg >= 1_500) return `${fmt(kg / 1_500)} × osobní auto`;
  return null;
}

// ---- Story cards ---------------------------------------------------------------

/** "Oproti říjnu": month names in the dative. */
const MONTH_DATIVE = ["lednu", "únoru", "březnu", "dubnu", "květnu", "červnu", "červenci", "srpnu", "září", "říjnu", "listopadu", "prosinci"];

export type RecapCard = { kicker: string; big: string; label: string; lines: { k: string; v: string }[] };

const nf1 = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });

export const fmtHours = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min`);
export const fmtTons = (kg: number) => (kg >= 1000 ? `${nf1.format(kg / 1000)} t` : `${nf0.format(kg)} kg`);

/** Czech plural: 1 trénink, 2–4 tréninky, 5+ tréninků. */
export function plural(n: number, one: string, few: string, many: string) {
  return n === 1 ? one : n >= 2 && n <= 4 ? few : many;
}

function diff(now: number, before: number, unit: (v: number) => string) {
  const d = now - before;
  if (Math.abs(d) < 0.5) return "stejně";
  return `${d > 0 ? "+" : "−"}${unit(Math.abs(d))}`;
}

/** Story cards in order; cards without data are left out. The overview comes after them. */
export function recapCards(r: Recap): RecapCard[] {
  const name = periodName(r.period);
  const prevName =
    r.period.kind === "month"
      ? MONTH_DATIVE[Number(addMonths(r.period.month, -1).slice(5, 7)) - 1]
      : `roku ${Number(r.period.year) - 1}`;
  const cards: RecapCard[] = [];

  const intro: RecapCard["lines"] = [{ k: "Čas v posilovně", v: fmtHours(r.minutes) }];
  if (r.period.kind === "year") intro.push({ k: "Týdnů s tréninkem", v: `${r.weeksActive} z ${r.weeksTotal}` });
  else if (r.longestGap !== null) intro.push({ k: "Nejdelší pauza", v: `${r.longestGap} ${plural(r.longestGap, "den", "dny", "dní")}` });
  if (r.previous) {
    intro.push({
      k: `Oproti ${prevName}`,
      v: diff(r.workouts, r.previous.workouts, (v) => `${v} ${plural(v, "trénink", "tréninky", "tréninků")}`),
    });
  }
  cards.push({
    kicker: r.finished ? `Tvůj ${name} je hotový` : `Tvůj ${name} zatím`,
    big: String(r.workouts),
    label: `${plural(r.workouts, "trénink", "tréninky", "tréninků")} za ${r.period.kind === "month" ? "měsíc" : "rok"}`,
    lines: intro,
  });

  if (r.workSets) {
    const lines = [{ k: "Zvednuto celkem", v: fmtTons(r.tonnage) }];
    const cmp = tonnageComparison(r.tonnage);
    if (cmp) lines.push({ k: "To je jako", v: cmp });
    if (r.avgRpe !== null) lines.push({ k: "Průměrné RPE", v: nf1.format(r.avgRpe) });
    cards.push({ kicker: "Odmakáno", big: nf0.format(r.workSets), label: plural(r.workSets, "pracovní série", "pracovní série", "pracovních sérií"), lines });
  }

  if (r.records.length) {
    cards.push({
      kicker: "Nové rekordy",
      big: String(r.records.length),
      label: `${plural(r.records.length, "cvik", "cviky", "cviků")} s novým maximem`,
      lines: r.records.slice(0, 3).map((x) => ({ k: `${x.name} (odhad 1RM)`, v: `${nf0.format(x.before)} → ${nf0.format(x.after)} kg` })),
    });
  }

  const top = r.groups[0];
  if (top?.sets) {
    const least = [...r.groups].reverse()[0];
    const lines = [{ k: `Série na ${top.label.toLowerCase()}`, v: String(top.sets) }];
    if (least && least.group !== top.group) lines.push({ k: "Nejméně", v: `${least.label} · ${least.sets} ${plural(least.sets, "série", "série", "sérií")}` });
    if (r.favorite) lines.push({ k: "Oblíbený cvik", v: r.favorite.name });
    const lvl = r.game?.topGroup;
    cards.push({
      kicker: "Nejpracovitější partie",
      big: top.label,
      label: lvl && lvl.after > lvl.before && lvl.label === top.label ? `level ${lvl.before} → ${lvl.after}, ${lvl.title}` : "nejvíc pracovních sérií",
      lines,
    });
  }

  if (r.game && r.game.xp) {
    const g = r.game;
    const lines: RecapCard["lines"] = [];
    if (g.titleAfter !== g.titleBefore) lines.push({ k: "Nový titul", v: g.titleAfter });
    if (g.topGroup && g.topGroup.after > g.topGroup.before) lines.push({ k: "Partie", v: `${g.topGroup.label} level ${g.topGroup.after}` });
    lines.push({ k: "Odznaky", v: g.badges.length ? `${g.badges.length} ${plural(g.badges.length, "nový", "nové", "nových")}` : "žádný nový" });
    cards.push({
      kicker: "Postup ve hře",
      big: `+${nf0.format(g.xp)}`,
      label: g.levelAfter > g.levelBefore ? `XP · level ${g.levelBefore} → ${g.levelAfter}` : `XP · level ${g.levelAfter}`,
      lines,
    });
  }

  if (r.game?.adherence !== null && r.game?.adherence !== undefined) {
    const lines: RecapCard["lines"] = [];
    if (r.bestDay) lines.push({ k: "Nejvíc sérií", v: `${r.bestDay.sets} · ${r.bestDay.title}` });
    if (r.period.kind === "month") lines.push({ k: "Týdnů s tréninkem", v: `${r.weeksActive} z ${r.weeksTotal}` });
    cards.push({ kicker: "Splněno", big: `${Math.round(r.game.adherence * 100)} %`, label: "plánu od trenéra", lines });
  }

  return cards;
}
