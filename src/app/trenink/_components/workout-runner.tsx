"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bandage,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Flag,
  ListChecks,
  MessageSquareQuote,
  Plus,
  Replace,
  SkipForward,
  Target,
  Trophy,
  Undo2,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  isFinished,
  nextPlannedIndex,
  pickNextExercise,
  plannedSet,
  prefillDraft,
  restAfter,
  setsOf,
  doneSetsOf,
  type GroupChanges,
} from "@/lib/workout/logic";
import type { PlannedSet } from "@/lib/schemas/plan";
import type { CardioResult, SessionExercise, SessionSet, WorkoutSession } from "@/lib/workout/types";
import {
  addExercise,
  deleteSet,
  removeAddedExercise,
  reorderExercises,
  saveSet,
  setSupersets,
  updateExercise,
  type ActionResult,
  type ExercisePatch,
} from "../actions";
import { CardioForm } from "./cardio-form";
import { fmtClock, KIND_LABEL, loggedLabel, plannedLabel } from "./format";
import { LastTimeCard } from "./last-time";
import { primeAudio, RestTimer, useNow, useWakeLock, type Rest } from "./rest-timer";
import { primeVoice } from "@/lib/voice";
import { restCueText } from "@/lib/workout/voice-cue";
import { SetEditor, type EditorValues } from "./set-editor";
import { displayName, exerciseProgress, FinishSheet } from "./sheets";
import { OverviewScreen } from "./overview-screen";
import { ReplaceSheet, type Replacement } from "./replace-sheet";
import { SkipSheet, type SkipChoice } from "./skip-sheet";
import { useSwipe } from "./use-swipe";
import type { CatalogExercise } from "@/lib/exercises/catalog";
import { SET_ISSUE_LABEL, SKIP_REASON_LABEL } from "@/lib/workout/skip";
import { lastTimeSummary, sessionExerciseKey, type Averages, type LastTimes } from "@/lib/workout/last-time";
import { RECORD_LABEL, sessionRecords, type RecordBook, type RecordKind } from "@/lib/workout/records";
import { PainSheet } from "./pain-sheet";
import { ChallengeCard } from "./challenge-card";
import { challengeDue, evaluateChallenge } from "@/lib/game/challenges";

type Unsaved = { label: string; error: string; run: () => Promise<ActionResult> };
type SheetName = "order" | "replace" | "add" | "finish" | "skip" | "skipSet" | "pain";

/** Local UI state that survives a reload (which exercise is open, running rest). */
type Stored = { currentId?: string; rest?: Rest | null };
const PLAN_OPEN_KEY = "atlas.workout.planOpen";

export function WorkoutRunner({
  session,
  catalog: initialCatalog,
  lastTimes,
  recordBook,
  averages,
  goalTags,
}: {
  session: WorkoutSession;
  catalog: CatalogExercise[];
  /** Last time per exercise; null = could not be loaded (then nothing is shown). */
  lastTimes: LastTimes | null;
  /** Bests from earlier workouts; null = could not be loaded (then no records are shown). */
  recordBook: RecordBook | null;
  /** Average of the last 6 weeks per exercise; null = could not be loaded. */
  averages: Averages | null;
  /** Active goals per catalog code, e.g. "Cíl: 5×3×85 kg do 31. 3." (information only). */
  goalTags: Record<string, string[]>;
}) {
  const [catalog, setCatalog] = useState(initialCatalog);
  const [exercises, setExercises] = useState(session.exercises);
  const [sets, setSets] = useState(session.sets);
  const [currentId, setCurrentId] = useState(
    () => pickNextExercise(session.exercises, session.sets, "") ?? session.exercises[0]?.id ?? "",
  );
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [extraSet, setExtraSet] = useState(false);
  const [rest, setRest] = useState<Rest | null>(null);
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [unsaved, setUnsaved] = useState<Record<string, Unsaved>>({});
  const [restored, setRestored] = useState(false);
  // New personal record, shown right after the set.
  const [record, setRecord] = useState<{ setId: string; text: string } | null>(null);
  // Challenge card opened again from the chip (exercise id); a due, unseen challenge opens by itself.
  const [challengeOpen, setChallengeOpen] = useState<string | null>(null);
  const [challengeToast, setChallengeToast] = useState<{ title: string; xp: number } | null>(null);
  // Plan of the exercise expanded or collapsed (then a progress bar shows the sets). Remembered for all workouts.
  const [planOpen, setPlanOpen] = useState(true);

  const records = useMemo(
    () => (recordBook ? sessionRecords(exercises, sets, recordBook, catalog) : new Map<string, RecordKind[]>()),
    [exercises, sets, recordBook, catalog],
  );
  useEffect(() => {
    if (!record) return;
    const timer = setTimeout(() => setRecord(null), 8000);
    return () => clearTimeout(timer);
  }, [record]);

  useEffect(() => {
    if (!challengeToast) return;
    const timer = setTimeout(() => setChallengeToast(null), 8000);
    return () => clearTimeout(timer);
  }, [challengeToast]);

  const now = useNow(true);
  useWakeLock();

  // Swipe left = next exercise, right = previous one (in the current order, no wrap-around).
  const swipe = useSwipe((direction) => {
    const index = exercises.findIndex((e) => e.id === currentId);
    const target = exercises[index + (direction === "left" ? 1 : -1)];
    if (target) goTo(target.id);
  });

  // Keep the active exercise chip in view (after a swipe, "Další", or jumping from the order sheet).
  const chipsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = chipsRef.current;
    const chip = nav?.querySelector<HTMLElement>(`[data-exercise-id="${currentId}"]`);
    if (!nav || !chip) return;
    const left = chip.offsetLeft - (nav.clientWidth - chip.offsetWidth) / 2;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    nav.scrollTo({ left: Math.max(0, left), behavior: smooth ? "smooth" : "auto" });
  }, [currentId]);

  // --- Remember open exercise and rest timer across reloads -------------------
  const storageKey = `atlas.workout.${session.id}`;
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) ?? "{}") as Stored;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from localStorage after hydration
      if (stored.currentId && session.exercises.some((e) => e.id === stored.currentId)) setCurrentId(stored.currentId);
      if (stored.rest && stored.rest.endsAt > Date.now()) setRest(stored.rest);
      if (localStorage.getItem(PLAN_OPEN_KEY) === "0") setPlanOpen(false);
    } catch {
      // Ignore broken storage.
    }
    setRestored(true);
  }, [storageKey, session.exercises]);

  useEffect(() => {
    if (!restored) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ currentId, rest } satisfies Stored));
    } catch {
      // Private mode or full storage: not important.
    }
  }, [storageKey, currentId, rest, restored]);

  // --- Saving: optimistic, failures stay listed and can be retried -------------
  const persist = useCallback((key: string, label: string, run: () => Promise<ActionResult>) => {
    run()
      .then(
        (result) => (result.ok ? null : result.error),
        () => "Bez připojení k internetu.",
      )
      .then((error) =>
        setUnsaved((prev) => {
          const next = { ...prev };
          if (error) next[key] = { label, error, run };
          else delete next[key];
          return next;
        }),
      );
  }, []);

  function retryAll() {
    Object.entries(unsaved).forEach(([key, item]) => persist(key, item.label, item.run));
  }

  // --- Derived ----------------------------------------------------------------
  const current = exercises.find((e) => e.id === currentId) ?? exercises[0];
  if (!current) {
    return <p className="text-muted-foreground">Trénink nemá žádné cviky.</p>;
  }
  const nextIndex = nextPlannedIndex(current, sets);
  const editingSet = editingSetId ? sets.find((s) => s.id === editingSetId) : undefined;
  const allDone = exercises.every((e) => isFinished(e, sets));
  const upcomingId = pickNextExercise(exercises, sets, current.id);
  const upcoming = upcomingId && upcomingId !== current.id ? exercises.find((e) => e.id === upcomingId) : undefined;
  const position = exercises.findIndex((e) => e.id === current.id) + 1;
  const challenge = current.challenge && !current.replacedWith ? current.challenge : null;
  const challengeDueNow = challenge ? challengeDue(current, sets) : false;
  const showChallenge =
    !!challenge && challengeDueNow && (challengeOpen === current.id || !current.challengeRevealedAt);
  const challengeResult = challenge ? (evaluateChallenge(current, sets, { final: false })?.result ?? null) : null;

  /**
   * Voice cue for a rest: the exercise picked as next when the rest started (not the one
   * being browsed). Its next planned set comes from the sets logged so far.
   */
  function restCue(r: Rest): ((leadS: number) => string) | null {
    const target = exercises.find((e) => e.id === r.nextExerciseId) ?? (r.nextExerciseId ? undefined : current);
    if (!target || target.skipped) return null;
    return (leadS) => restCueText(leadS, target, sets, nextPlannedIndex(target, sets), displayName(target));
  }

  // --- Actions ----------------------------------------------------------------
  function togglePlan() {
    const next = !planOpen;
    setPlanOpen(next);
    try {
      localStorage.setItem(PLAN_OPEN_KEY, next ? "1" : "0");
    } catch {
      // Not important.
    }
  }

  /** Challenge card closed (or answered): it counts as seen. */
  function closeChallenge(manual?: boolean) {
    setChallengeOpen(null);
    const patch: ExercisePatch = {};
    const local: Partial<SessionExercise> = {};
    if (!current.challengeRevealedAt) {
      patch.challengeRevealed = true;
      local.challengeRevealedAt = new Date().toISOString();
    }
    if (manual !== undefined) {
      patch.challengeManual = manual;
      local.challengeManual = manual;
      if (manual) navigator.vibrate?.([30, 60, 30]);
    }
    if (Object.keys(patch).length) patchExercise(current, patch, local, "challenge");
  }

  function goTo(id: string) {
    setCurrentId(id);
    setEditingSetId(null);
    setExtraSet(false);
  }

  function confirmSet(values: EditorValues) {
    primeAudio();
    primeVoice();
    const plannedIndex = extraSet ? null : nextIndex;
    const planned = plannedSet(current, plannedIndex);
    const lastOwn = doneSetsOf(sets, current.id).at(-1);
    const set: SessionSet = {
      id: crypto.randomUUID(),
      exerciseId: current.id,
      plannedIndex,
      kind: planned?.kind ?? lastOwn?.kind ?? "working",
      reps: values.reps,
      durationS: values.durationS,
      weightKg: values.weightKg,
      rpe: values.rpe,
      note: values.note || null,
      completedAt: new Date().toISOString(),
      skipped: false,
      skipReason: null,
      issues: values.issues,
    };
    const nextSets = [...sets, set];
    setSets(nextSets);
    setExtraSet(false);
    const found = recordBook ? sessionRecords(exercises, nextSets, recordBook, catalog).get(set.id) : undefined;
    if (found?.length) {
      navigator.vibrate?.([30, 60, 30]);
      setRecord({
        setId: set.id,
        text: `${displayName(current)}: ${loggedLabel(set)} · ${found.map((k) => RECORD_LABEL[k]).join(", ")}`,
      });
    }
    persist(`set:${set.id}`, `série (${displayName(current)})`, () => saveSet({ ...set, sessionId: session.id }));

    // A challenge met by this set: short toast (rest limits are only judged after the workout).
    if (current.challenge && current.challenge.goal.type !== "rest_max_s" && current.challenge.goal.type !== "manual") {
      const before = evaluateChallenge(current, sets, { final: false })?.result;
      const after = evaluateChallenge(current, nextSets, { final: false })?.result;
      if (after === "completed" && before !== "completed") {
        navigator.vibrate?.([30, 60, 30]);
        setChallengeToast({ title: current.challenge.title, xp: current.challenge.xp });
      }
    }

    const nextId = pickNextExercise(exercises, nextSets, current.id);
    const restS = restAfter(current, plannedIndex);
    if (restS > 0 && nextId) {
      const next = exercises.find((e) => e.id === nextId);
      const startedAt = Date.now();
      setRest({
        startedAt,
        endsAt: startedAt + restS * 1000,
        label: next && next.id !== current.id ? `další ${displayName(next)}` : displayName(current),
        nextExerciseId: nextId,
      });
    } else {
      setRest(null);
    }
    if (nextId) goTo(nextId);
  }

  function saveEditedSet(set: SessionSet, values: EditorValues) {
    const updated: SessionSet = { ...set, ...values, note: values.note || null };
    setSets((prev) => prev.map((s) => (s.id === set.id ? updated : s)));
    setEditingSetId(null);
    persist(`set:${set.id}`, `série (${displayName(current)})`, () =>
      saveSet({ ...updated, sessionId: session.id }),
    );
  }

  function removeSet(set: SessionSet) {
    setSets((prev) => prev.filter((s) => s.id !== set.id));
    setEditingSetId(null);
    persist(`set:${set.id}`, `smazání série`, () => deleteSet(set.id));
  }

  function patchExercise(ex: SessionExercise, patch: ExercisePatch, local: Partial<SessionExercise>, field: string) {
    setExercises((prev) => prev.map((e) => (e.id === ex.id ? { ...e, ...local } : e)));
    persist(`ex:${ex.id}:${field}`, displayName({ ...ex, ...local }), () => updateExercise(ex.id, patch));
  }

  function reorder(next: SessionExercise[]) {
    const ordered = next.map((e, i) => ({ ...e, sortOrder: i }));
    setExercises(ordered);
    persist("order", "pořadí cviků", () =>
      reorderExercises(
        session.id,
        ordered.map((e) => e.id),
      ),
    );
    return ordered;
  }

  /** Station is taken: move this exercise to the end and go to the next one. */
  function postpone() {
    const ordered = reorder([...exercises.filter((e) => e.id !== current.id), current]);
    const next = ordered.find((e) => e.id !== current.id && !isFinished(e, sets));
    if (next) goTo(next.id);
  }

  function skip({ reason, note }: SkipChoice) {
    setSheet(null);
    const local = { skipped: true, skipReason: reason, skipNote: note || null };
    patchExercise(current, { skipped: true, skipReason: reason, skipNote: note || null }, local, "skip");
    const updated = exercises.map((e) => (e.id === current.id ? { ...e, ...local } : e));
    const next = pickNextExercise(updated, sets, current.id);
    if (next) goTo(next);
  }

  function unskip() {
    patchExercise(
      current,
      { skipped: false, skipReason: null, skipNote: null },
      { skipped: false, skipReason: null, skipNote: null },
      "skip",
    );
  }

  /** Skip the next planned set (or all that are left): no time, pain… */
  function skipSets({ reason, note, allRemaining }: SkipChoice) {
    setSheet(null);
    if (current.plan.type !== "strength" || nextIndex === null) return;
    const done = new Set(setsOf(sets, current.id).map((s) => s.plannedIndex));
    const indexes = allRemaining
      ? current.plan.sets.map((_, i) => i).filter((i) => !done.has(i))
      : [nextIndex];
    const created: SessionSet[] = indexes.map((i) => ({
      id: crypto.randomUUID(),
      exerciseId: current.id,
      plannedIndex: i,
      kind: current.plan.type === "strength" ? (current.plan.sets[i]?.kind ?? "working") : "working",
      reps: null,
      durationS: null,
      weightKg: null,
      rpe: null,
      note: note || null,
      completedAt: new Date().toISOString(),
      skipped: true,
      skipReason: reason,
      issues: [],
    }));
    const nextSets = [...sets, ...created];
    setSets(nextSets);
    for (const set of created) {
      persist(`set:${set.id}`, `vynechaná série (${displayName(current)})`, () =>
        saveSet({ ...set, sessionId: session.id }),
      );
    }
    const nextId = pickNextExercise(exercises, nextSets, current.id);
    if (nextId && nextId !== current.id) goTo(nextId);
  }

  function replace({ exercise, plan }: Replacement) {
    setSheet(null);
    patchExercise(
      current,
      { replacement: { exerciseId: exercise.id, name: exercise.name, plan } },
      {
        plan,
        replacement: plan,
        replacedWith: exercise.name,
        replacedExercise: { id: exercise.id, code: exercise.code, name: exercise.name },
      },
      "replace",
    );
  }

  function revertReplacement() {
    setSheet(null);
    patchExercise(
      current,
      { replacement: null },
      { plan: current.adjusted ?? current.original, replacement: null, replacedWith: null, replacedExercise: null },
      "replace",
    );
  }

  /** Exercise that is not in the plan: goes to the end of the workout and opens. */
  function addNew({ exercise, plan }: Replacement) {
    setSheet(null);
    const added: SessionExercise = {
      id: crypto.randomUUID(),
      planIndex: null,
      added: true,
      sortOrder: exercises.length,
      group: null,
      plan,
      original: plan,
      exercise: { id: exercise.id, code: exercise.code, name: exercise.name },
      replacedWith: null,
      replacedExercise: null,
      replacement: null,
      adjusted: null,
      skipped: false,
      skipReason: null,
      skipNote: null,
      pain: null,
      notes: null,
      cardio: { durationMin: null, distanceKm: null, avgHr: null, maxHr: null, doneAt: null },
      challenge: null,
      challengeRevealedAt: null,
      challengeManual: null,
    };
    setExercises((prev) => [...prev, added]);
    persist(`add:${added.id}`, `přidaný cvik (${exercise.name})`, () =>
      addExercise({
        id: added.id,
        sessionId: session.id,
        exerciseId: exercise.id,
        name: exercise.name,
        plan,
        sortOrder: added.sortOrder,
      }),
    );
    goTo(added.id);
  }

  /** Added by mistake: take it out again (only without logged sets). */
  function removeAdded() {
    setSheet(null);
    const removed = current;
    const rest = exercises.filter((e) => e.id !== removed.id);
    setExercises(rest);
    setUnsaved((prev) => {
      const next = { ...prev };
      delete next[`add:${removed.id}`];
      return next;
    });
    persist(`remove:${removed.id}`, `odebrání cviku (${displayName(removed)})`, () => removeAddedExercise(removed.id));
    const next = pickNextExercise(rest, sets, "") ?? rest[0]?.id;
    if (next) goTo(next);
  }

  /** Supersets joined or split in the overview. */
  function applyGroups(changes: GroupChanges) {
    if (!changes.size) return;
    setExercises((prev) => prev.map((e) => (changes.has(e.id) ? { ...e, group: changes.get(e.id) ?? null } : e)));
    const list = [...changes].map(([id, group]) => ({ id, group }));
    persist(`groups:${list.map((c) => c.id).join(",")}`, "supersérie", () => setSupersets(session.id, list));
  }

  function saveCardio(result: CardioResult) {
    patchExercise(current, { cardio: result }, { cardio: result }, "cardio");
    const updated = exercises.map((e) => (e.id === current.id ? { ...e, cardio: result } : e));
    const next = pickNextExercise(updated, sets, current.id);
    if (next && next !== current.id) goTo(next);
  }

  const unsavedItems = Object.values(unsaved);

  return (
    <div className={cn("flex flex-col gap-4", rest ? "pb-52" : "pb-4")}>
      {/* Header: back home (workout keeps running), title + total time, finish */}
      <header className="flex items-center gap-2">
        <Link
          href="/"
          aria-label="Domů (trénink běží dál)"
          className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground"
        >
          <ChevronLeft className="size-6" aria-hidden="true" />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold">{session.title}</span>
          <span className="font-heading text-xl font-bold tabular-nums" suppressHydrationWarning>
            {fmtClock((now - Date.parse(session.startedAt)) / 1000)}
          </span>
        </div>
        <Button
          variant={allDone ? "default" : "secondary"}
          className="h-11 rounded-full px-4 font-semibold"
          onClick={() => setSheet("finish")}
        >
          <Flag aria-hidden="true" />
          Dokončit
        </Button>
      </header>

      {unsavedItems.length ? (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-2xl border border-destructive/40 bg-card py-2 pr-2 pl-4 text-sm"
        >
          <CloudOff className="size-5 shrink-0 text-destructive" aria-hidden="true" />
          <span className="min-w-0 flex-1 text-destructive">
            Neuloženo: {[...new Set(unsavedItems.map((u) => u.label))].join(", ")}
          </span>
          <Button variant="secondary" className="h-11 rounded-xl" onClick={retryAll}>
            Zkusit znovu
          </Button>
        </div>
      ) : null}

      {record ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl bg-brand-gradient p-[1.5px]"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-[15px] bg-card py-2 pr-1 pl-4">
            <Trophy className="size-6 shrink-0 text-primary" aria-hidden="true" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-heading font-bold">Nový osobní rekord!</span>
              <span className="text-sm text-muted-foreground">{record.text}</span>
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-11 shrink-0 rounded-full"
              onClick={() => setRecord(null)}
              aria-label="Zavřít"
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}

      {challengeToast ? (
        <div role="status" className="flex items-center gap-3 rounded-2xl bg-brand-gradient p-[1.5px]">
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-[15px] bg-card py-2 pr-1 pl-4">
            <Zap className="size-6 shrink-0 text-primary" aria-hidden="true" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-heading font-bold">Výzva splněna! +{challengeToast.xp} XP</span>
              <span className="text-sm text-muted-foreground">{challengeToast.title}</span>
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-11 shrink-0 rounded-full"
              onClick={() => setChallengeToast(null)}
              aria-label="Zavřít"
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}

      {/* Exercise chips: jump to any exercise */}
      <nav ref={chipsRef} aria-label="Cviky" className="relative -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1">
        <Button
          variant="secondary"
          className="h-11 shrink-0 rounded-full px-3.5"
          onClick={() => setSheet("order")}
        >
          <ListChecks aria-hidden="true" />
          Přehled
        </Button>
        {exercises.map((ex) => {
          const finished = isFinished(ex, sets);
          const active = ex.id === current.id;
          return (
            <button
              key={ex.id}
              data-exercise-id={ex.id}
              type="button"
              onClick={() => goTo(ex.id)}
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex h-11 max-w-48 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors",
                active ? "bg-brand-gradient text-primary-foreground" : "bg-card text-muted-foreground",
                finished && !active && "opacity-60",
              )}
            >
              {finished ? <Check className="size-4 shrink-0" aria-label="hotovo" /> : null}
              <span className="truncate">{displayName(ex)}</span>
            </button>
          );
        })}
      </nav>

      {showChallenge && challenge ? (
        <ChallengeCard
          key={current.id}
          challenge={challenge}
          result={challengeResult}
          manual={current.challengeManual}
          onClose={() => closeChallenge()}
          onManual={(done) => closeChallenge(done)}
        />
      ) : null}

      {/* Current exercise + input: swipe left / right for the next / previous exercise */}
      <div className="flex flex-col gap-4" {...swipe}>
      {/* Current exercise */}
      <section className="flex flex-col gap-4 rounded-[20px] border border-border bg-card p-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-widest text-primary">
            Cvik {position} z {exercises.length} · {exerciseProgress(current, sets)}
          </span>
          <h1
            className={cn(
              "font-heading text-[26px] leading-tight font-bold",
              current.plan.type === "cardio" && "text-info",
            )}
          >
            {displayName(current)}
          </h1>
          <ExerciseMeta exercise={current} />
          <CoachNote exercise={current} catalog={catalog} />
          <GoalTags exercise={current} tags={goalTags} />
          {challenge && challengeDueNow && !showChallenge ? (
            <button
              type="button"
              onClick={() => setChallengeOpen(current.id)}
              className="mt-1 flex min-h-11 items-center gap-2 self-start rounded-full border border-primary/50 px-3.5 text-sm font-medium"
            >
              <Zap className="size-4 text-primary" aria-hidden="true" />
              Výzva: {challenge.title}
              {challengeResult === "completed" ? <Check className="size-4 text-primary" aria-label="splněno" /> : null}
            </button>
          ) : null}
        </div>

        {lastTimes ? (
          <LastTimeCard
            last={lastTimes[sessionExerciseKey(current, catalog)]}
            average={averages?.[sessionExerciseKey(current, catalog)]}
            now={session.startedAt}
            exercise={current}
            sets={sets}
          />
        ) : null}

        <div className="grid grid-cols-4 gap-1.5">
          <ActionButton icon={SkipForward} label="Později" onClick={postpone} disabled={exercises.length < 2} />
          <ActionButton icon={Replace} label="Nahradit" onClick={() => setSheet("replace")} />
          {current.skipped ? (
            <ActionButton icon={Undo2} label="Vrátit" onClick={unskip} />
          ) : (
            <ActionButton icon={ChevronRight} label="Vynechat" onClick={() => setSheet("skip")} />
          )}
          <ActionButton icon={Bandage} label="Bolest" onClick={() => setSheet("pain")} />
        </div>
        {current.pain ? (
          <button
            type="button"
            onClick={() => setSheet("pain")}
            className="-mt-1 rounded-xl border border-destructive/40 px-3 py-2.5 text-left text-sm text-destructive"
          >
            Bolest: {current.pain}
          </button>
        ) : null}

        {current.plan.type === "strength" ? (
          <>
            <button
              type="button"
              onClick={togglePlan}
              aria-expanded={planOpen}
              className="-my-1 flex min-h-11 items-center justify-between rounded-xl text-sm font-semibold text-muted-foreground"
            >
              Plán: {current.plan.sets.length} {current.plan.sets.length === 1 ? "série" : current.plan.sets.length < 5 ? "série" : "sérií"}
              <ChevronDown className={cn("size-5 transition-transform", planOpen && "rotate-180")} aria-hidden="true" />
            </button>
            {planOpen ? (
              <SetList
                exercise={current}
                sets={sets}
                records={records}
                nextIndex={extraSet ? null : nextIndex}
                editingSetId={editingSetId}
                onEdit={(id) => setEditingSetId(editingSetId === id ? null : id)}
              />
            ) : null}
          </>
        ) : null}
      </section>

      {/* Input area */}
      <section className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-4">
        {!planOpen && current.plan.type === "strength" && !current.skipped ? (
          <SetProgress
            exercise={current}
            sets={sets}
            nextIndex={extraSet ? null : nextIndex}
            editingSetId={editingSetId}
            onEdit={(id) => setEditingSetId(editingSetId === id ? null : id)}
          />
        ) : null}
        {current.skipped ? (
          <p className="text-sm text-muted-foreground">
            Cvik je vynechaný
            {current.skipReason ? ` (${SKIP_REASON_LABEL[current.skipReason].toLowerCase()})` : ""}. Klepni na
            „Vrátit“, pokud ho přece jen uděláš.
          </p>
        ) : current.plan.type === "cardio" ? (
          <CardioForm key={current.id} plan={current.plan} result={current.cardio} onSave={saveCardio} />
        ) : editingSet?.skipped ? (
          <div className="flex flex-col gap-3">
            <EditorTitle
              title="Vynechaná série"
              subtitle={[
                editingSet.skipReason ? SKIP_REASON_LABEL[editingSet.skipReason] : null,
                editingSet.note,
              ]
                .filter(Boolean)
                .join(" · ")}
            />
            <div className="flex gap-2">
              <Button variant="secondary" className="h-12 flex-1 rounded-2xl" onClick={() => setEditingSetId(null)}>
                Zavřít
              </Button>
              <Button className="h-12 flex-1 rounded-2xl font-bold" onClick={() => removeSet(editingSet)}>
                <Undo2 aria-hidden="true" />
                Vrátit sérii
              </Button>
            </div>
          </div>
        ) : editingSet ? (
          <>
            <EditorTitle title="Úprava série" subtitle={loggedLabel(editingSet)} />
            <SetEditor
              key={editingSet.id}
              initial={{
                reps: editingSet.reps,
                durationS: editingSet.durationS,
                weightKg: editingSet.weightKg,
                rpe: editingSet.rpe,
                note: editingSet.note ?? "",
                issues: editingSet.issues,
              }}
              timed={editingSet.durationS !== null}
              perSide={current.plan.per_side ?? false}
              submitLabel="Uložit změnu"
              onSubmit={(values) => saveEditedSet(editingSet, values)}
              onDelete={() => removeSet(editingSet)}
              onCancel={() => setEditingSetId(null)}
            />
          </>
        ) : nextIndex !== null || extraSet ? (
          <NextSetEditor
            exercise={current}
            sets={sets}
            plannedIndex={extraSet ? null : nextIndex}
            onSubmit={confirmSet}
            onCancel={extraSet ? () => setExtraSet(false) : undefined}
            onSkip={extraSet ? undefined : () => setSheet("skipSet")}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <p className="flex items-center gap-2 font-semibold">
              <Check className="size-5 text-primary" aria-hidden="true" />
              Všechny série hotové
            </p>
            <Button variant="secondary" className="h-12 rounded-2xl" onClick={() => setExtraSet(true)}>
              <Plus aria-hidden="true" />
              Přidat sérii navíc
            </Button>
          </div>
        )}

        {isFinished(current, sets) && !editingSet && !extraSet ? (
          upcoming ? (
            <Button className="h-14 rounded-2xl text-[17px] font-bold" onClick={() => goTo(upcoming.id)}>
              Další: {displayName(upcoming)}
              <ChevronRight aria-hidden="true" />
            </Button>
          ) : allDone ? (
            <Button className="h-14 rounded-2xl text-[17px] font-bold" onClick={() => setSheet("finish")}>
              <Flag aria-hidden="true" />
              Dokončit trénink
            </Button>
          ) : null
        ) : null}
      </section>

      </div>

      {rest ? (
        <RestTimer
          rest={rest}
          cue={restCue(rest)}
          onAdd={(s) =>
            setRest((r) => {
              if (!r) return r;
              const now = Date.now();
              // Shortening can end the rest right away, never before "now".
              const endsAt = s > 0 ? Math.max(r.endsAt, now) + s * 1000 : Math.max(now, r.endsAt + s * 1000);
              return { ...r, endsAt };
            })
          }
          onSkip={() => setRest(null)}
        />
      ) : null}

      {sheet === "order" ? (
        <OverviewScreen
          title={session.title}
          startedAt={session.startedAt}
          exercises={exercises}
          sets={sets}
          currentId={current.id}
          lastOf={(ex) => {
            const last = lastTimes?.[sessionExerciseKey(ex, catalog)];
            return last ? lastTimeSummary(last) : null;
          }}
          onSelect={(id) => {
            goTo(id);
            setSheet(null);
          }}
          onReorder={reorder}
          onGroups={applyGroups}
          onAdd={() => setSheet("add")}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "add" ? (
        <ReplaceSheet
          exercise={null}
          catalog={catalog}
          hasLoggedSets={false}
          onSave={addNew}
          onCatalogAdd={(e) => setCatalog((prev) => [...prev, e])}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "replace" ? (
        <ReplaceSheet
          exercise={current}
          catalog={catalog}
          hasLoggedSets={
            current.plan.type === "cardio" ? current.cardio.doneAt !== null : setsOf(sets, current.id).length > 0
          }
          onSave={replace}
          onRevert={revertReplacement}
          onRemove={current.added ? removeAdded : undefined}
          onCatalogAdd={(e) => setCatalog((prev) => [...prev, e])}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "pain" ? (
        <PainSheet
          exerciseName={displayName(current)}
          initial={current.pain ?? ""}
          onSave={(pain) => {
            setSheet(null);
            patchExercise(current, { pain }, { pain }, "pain");
          }}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "skip" ? (
        <SkipSheet
          title="Vynechat cvik"
          description={`„${displayName(current)}“ dnes neuděláš. Trenér v protokolu uvidí proč.`}
          submitLabel="Vynechat cvik"
          onSave={skip}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "skipSet" && current.plan.type === "strength" && nextIndex !== null ? (
        <SkipSheet
          title="Vynechat sérii"
          description={`Série ${nextIndex + 1} z ${current.plan.sets.length} (${displayName(current)}) se nezapíše, v protokolu bude jako vynechaná.`}
          remaining={remainingPlanned(current, sets)}
          submitLabel="Vynechat sérii"
          onSave={skipSets}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "finish" ? (
        <FinishSheet
          sessionId={session.id}
          startedAt={session.startedAt}
          exercises={exercises}
          sets={sets}
          unsavedCount={unsavedItems.length}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </div>
  );
}

/** Planned sets not logged or skipped yet. */
function remainingPlanned(ex: SessionExercise, sets: SessionSet[]) {
  if (ex.plan.type !== "strength") return 0;
  const covered = new Set(setsOf(sets, ex.id).map((s) => s.plannedIndex));
  return ex.plan.sets.filter((_, i) => !covered.has(i)).length;
}

/** Active goals of the exercise being done (the replacement when replaced). Information only. */
function GoalTags({ exercise, tags }: { exercise: SessionExercise; tags: Record<string, string[]> }) {
  const ref = exercise.replacedWith ? exercise.replacedExercise : exercise.exercise;
  const list = ref?.code ? tags[ref.code] : undefined;
  if (!list?.length) return null;
  return (
    <ul className="mt-1 flex flex-wrap gap-1.5">
      {list.map((tag) => (
        <li
          key={tag}
          className="flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground"
        >
          <Target className="size-3.5 text-primary" aria-hidden="true" />
          {tag}
        </li>
      ))}
    </ul>
  );
}

/** The coach's standing cue for the exercise being done (the replacement when replaced). */
function CoachNote({ exercise, catalog }: { exercise: SessionExercise; catalog: CatalogExercise[] }) {
  const ref = exercise.replacedWith ? exercise.replacedExercise : exercise.exercise;
  const note = ref ? catalog.find((e) => e.id === ref.id)?.coachNote : null;
  if (!note) return null;
  return (
    <p className="mt-1.5 flex gap-2 rounded-xl bg-primary/10 px-3 py-2.5 text-sm leading-relaxed">
      <MessageSquareQuote className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      <span>
        <span className="sr-only">Poznámka trenéra: </span>
        {note}
      </span>
    </p>
  );
}

function ExerciseMeta({ exercise }: { exercise: SessionExercise }) {
  const { plan } = exercise;
  const parts: string[] = [];
  if (exercise.added) parts.push("přidaný v posilovně");
  if (exercise.replacedWith) parts.push(`místo: ${exercise.original.name}`);
  if (exercise.group) parts.push(`supersérie ${exercise.group}`);
  if (plan.type === "strength") {
    if (plan.equipment) parts.push(plan.equipment);
    if (plan.per_side) parts.push("na každou stranu");
  } else {
    if (plan.intensity) parts.push(plan.intensity);
    if (plan.target_hr) parts.push(`tep ${plan.target_hr.min}–${plan.target_hr.max}`);
    parts.push(`plán ${plan.duration_min} min${plan.distance_km !== undefined ? ` · ${plan.distance_km} km` : ""}`);
  }
  return (
    <>
      {parts.length ? <span className="text-sm text-muted-foreground">{parts.join(" · ")}</span> : null}
      {plan.notes ? (
        <p className="mt-1.5 rounded-xl bg-background px-3 py-2.5 text-sm leading-relaxed text-muted-foreground">
          {plan.notes}
        </p>
      ) : null}
    </>
  );
}

function ActionButton({
  icon: Icon,
  label,
  onClick,
  disabled,
}: {
  icon: typeof Check;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      variant="secondary"
      className="h-14 flex-col gap-0.5 rounded-xl px-1 text-[12px] text-muted-foreground"
      onClick={onClick}
      disabled={disabled}
    >
      <Icon aria-hidden="true" />
      {label}
    </Button>
  );
}

type SetRow = { key: string; planned: PlannedSet | null; logged: SessionSet | undefined; isNext: boolean };

/** Planned sets (and extra sets) with what was logged or skipped. */
function setRows(exercise: SessionExercise, sets: SessionSet[], nextIndex: number | null): SetRow[] {
  if (exercise.plan.type !== "strength") return [];
  const own = setsOf(sets, exercise.id);
  return [
    ...exercise.plan.sets.map((planned, i) => ({
      key: `p${i}`,
      planned,
      logged: own.find((s) => s.plannedIndex === i),
      isNext: i === nextIndex,
    })),
    ...own
      .filter((s) => s.plannedIndex === null)
      .map((s) => ({ key: s.id, planned: null, logged: s, isNext: false })),
  ];
}

/** Planned sets with what was logged; tap a logged set to fix it. */
function SetList({
  exercise,
  sets,
  records,
  nextIndex,
  editingSetId,
  onEdit,
}: {
  exercise: SessionExercise;
  sets: SessionSet[];
  records: Map<string, RecordKind[]>;
  nextIndex: number | null;
  editingSetId: string | null;
  onEdit: (id: string) => void;
}) {
  const rows = setRows(exercise, sets, nextIndex);
  if (!rows.length) return null;

  return (
    <ol className="flex flex-col gap-1.5">
      {rows.map((row, i) => {
        const kind = row.logged?.kind ?? row.planned?.kind ?? "working";
        const skipped = row.logged?.skipped ?? false;
        const content = (
          <>
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                skipped
                  ? "border border-dashed border-muted-foreground/60 text-muted-foreground"
                  : row.logged
                    ? "bg-brand-gradient text-primary-foreground"
                    : "bg-secondary text-muted-foreground",
              )}
            >
              {skipped ? (
                <SkipForward className="size-3.5" aria-label="vynecháno" />
              ) : row.logged ? (
                <Check className="size-4" aria-label="hotovo" />
              ) : (
                i + 1
              )}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span
                className={cn(
                  "text-[15px] font-medium",
                  ((!row.logged && !row.isNext) || skipped) && "text-muted-foreground",
                  skipped && "line-through",
                )}
              >
                {row.logged && !skipped ? loggedLabel(row.logged) : row.planned ? plannedLabel(row.planned) : ""}
              </span>
              <span className="text-xs text-muted-foreground">
                {[
                  skipped
                    ? `vynecháno${row.logged?.skipReason ? `: ${SKIP_REASON_LABEL[row.logged.skipReason].toLowerCase()}` : ""}`
                    : null,
                  row.logged && records.has(row.logged.id) ? "osobní rekord" : null,
                  kind !== "working" ? KIND_LABEL[kind] : null,
                  row.logged && !skipped && row.planned ? `plán ${plannedLabel(row.planned)}` : null,
                  row.logged && !row.planned ? "série navíc" : null,
                  ...(row.logged?.issues ?? []).map((i) => SET_ISSUE_LABEL[i].toLowerCase()),
                  row.logged?.note,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
          </>
        );
        const className = cn(
          "flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-left",
          row.isNext && "bg-secondary ring-1 ring-primary/60",
          row.logged && editingSetId === row.logged.id && "bg-secondary ring-1 ring-primary",
        );
        return (
          <li key={row.key}>
            {row.logged ? (
              <button type="button" className={className} onClick={() => onEdit(row.logged!.id)}>
                {content}
              </button>
            ) : (
              <div className={className}>{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Compact progress of the sets when the plan is collapsed: one segment per set. */
function SetProgress({
  exercise,
  sets,
  nextIndex,
  editingSetId,
  onEdit,
}: {
  exercise: SessionExercise;
  sets: SessionSet[];
  nextIndex: number | null;
  editingSetId: string | null;
  onEdit: (id: string) => void;
}) {
  const rows = setRows(exercise, sets, nextIndex);
  if (!rows.length) return null;
  const covered = rows.filter((r) => r.logged).length;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between text-xs text-muted-foreground">
        <span>Série</span>
        <span className="tabular-nums">
          {covered} / {rows.length}
        </span>
      </div>
      <ol className="flex gap-1" aria-label={`Hotovo ${covered} z ${rows.length} sérií`}>
        {rows.map((row, i) => {
          const skipped = row.logged?.skipped ?? false;
          const className = cn(
            "h-2.5 w-full rounded-full",
            skipped
              ? "border border-dashed border-muted-foreground/60"
              : row.logged
                ? "bg-brand-gradient"
                : row.isNext
                  ? "bg-primary/35 ring-1 ring-primary"
                  : "bg-secondary",
            row.logged && editingSetId === row.logged.id && "ring-2 ring-primary",
          );
          const label = `Série ${i + 1}${skipped ? " vynechaná" : row.logged ? " hotová" : row.isNext ? " teď" : ""}`;
          return (
            <li key={row.key} className="flex-1">
              {row.logged ? (
                // Taller invisible hit area, the bar itself stays thin.
                <button
                  type="button"
                  onClick={() => onEdit(row.logged!.id)}
                  aria-label={`${label}, upravit`}
                  className="flex h-11 w-full items-center"
                >
                  <span className={className} />
                </button>
              ) : (
                <span className="flex h-11 w-full items-center" aria-label={label}>
                  <span className={className} />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function EditorTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col">
      <h2 className="font-heading text-lg font-bold">{title}</h2>
      {subtitle ? <span className="text-sm text-muted-foreground">{subtitle}</span> : null}
    </div>
  );
}

function NextSetEditor({
  exercise,
  sets,
  plannedIndex,
  onSubmit,
  onCancel,
  onSkip,
}: {
  exercise: SessionExercise;
  sets: SessionSet[];
  plannedIndex: number | null;
  onSubmit: (values: EditorValues) => void;
  onCancel?: () => void;
  onSkip?: () => void;
}) {
  if (exercise.plan.type !== "strength") return null;
  const planned = plannedSet(exercise, plannedIndex);
  const last = doneSetsOf(sets, exercise.id).at(-1);
  const timed = planned ? planned.duration_s !== undefined : last?.durationS != null;
  const title = planned
    ? `Série ${plannedIndex! + 1} z ${exercise.plan.sets.length}${planned.kind !== "working" ? ` · ${KIND_LABEL[planned.kind]}` : ""}`
    : "Série navíc";
  const subtitle = planned
    ? [`plán ${plannedLabel(planned)}`, planned.note].filter(Boolean).join(" · ")
    : undefined;

  return (
    <>
      <EditorTitle title={title} subtitle={subtitle} />
      <SetEditor
        key={`${exercise.id}:${plannedIndex ?? "extra"}:${sets.length}`}
        initial={prefillDraft(exercise, sets, plannedIndex)}
        timed={timed}
        perSide={exercise.plan.per_side ?? false}
        holdTimer
        submitLabel="Potvrdit sérii"
        onSubmit={onSubmit}
        onCancel={onCancel}
      />
      {onSkip ? (
        <Button variant="ghost" className="h-11 rounded-2xl text-muted-foreground" onClick={onSkip}>
          <SkipForward aria-hidden="true" />
          Vynechat sérii
        </Button>
      ) : null}
    </>
  );
}
