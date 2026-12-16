"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Check, CircleDashed, Flag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { exerciseStatus, isFinished, setsOf } from "@/lib/workout/logic";
import type { SessionExercise, SessionSet } from "@/lib/workout/types";
import { abandonWorkout, finishWorkout } from "../actions";
import { fmtClock, fmtNum } from "./format";
import { Sheet } from "./sheet";

export function exerciseProgress(ex: SessionExercise, sets: SessionSet[]) {
  if (ex.skipped) return "vynecháno";
  if (ex.plan.type === "cardio") return ex.cardio.doneAt ? "hotovo" : "kardio";
  const planned = ex.plan.sets.length;
  const done = setsOf(sets, ex.id).filter((s) => s.plannedIndex !== null).length;
  return done >= planned ? "hotovo" : `${done} z ${planned} sérií`;
}

export function displayName(ex: SessionExercise) {
  return ex.replacedWith || ex.plan.name;
}

/** Order of exercises: tap to jump to an exercise, arrows to move it. */
export function OrderSheet({
  exercises,
  sets,
  currentId,
  onSelect,
  onReorder,
  onClose,
}: {
  exercises: SessionExercise[];
  sets: SessionSet[];
  currentId: string;
  onSelect: (id: string) => void;
  onReorder: (next: SessionExercise[]) => void;
  onClose: () => void;
}) {
  function move(index: number, by: -1 | 1) {
    const target = index + by;
    if (target < 0 || target >= exercises.length) return;
    const next = [...exercises];
    [next[index], next[target]] = [next[target], next[index]];
    onReorder(next);
  }

  return (
    <Sheet title="Pořadí cviků" onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        Stanoviště obsazené? Klepni na cvik, na který jdeš teď, nebo šipkami změň pořadí.
      </p>
      <ol className="flex flex-col gap-2">
        {exercises.map((ex, i) => {
          const finished = isFinished(ex, sets);
          const current = ex.id === currentId;
          return (
            <li
              key={ex.id}
              className={cn(
                "flex items-center gap-1 rounded-2xl bg-secondary py-1 pr-1 pl-1",
                current && "ring-2 ring-primary",
              )}
            >
              <button
                type="button"
                onClick={() => onSelect(ex.id)}
                className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-left"
              >
                {finished ? (
                  <Check className="size-5 shrink-0 text-primary" aria-label="hotovo" />
                ) : (
                  <CircleDashed className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
                <span className="flex min-w-0 flex-col">
                  <span className={cn("truncate font-semibold", ex.plan.type === "cardio" && "text-info")}>
                    {displayName(ex)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {current ? "teď · " : ""}
                    {exerciseProgress(ex, sets)}
                  </span>
                </span>
              </button>
              <Button
                variant="ghost"
                size="icon"
                className="size-11 rounded-xl"
                disabled={i === 0}
                onClick={() => move(i, -1)}
                aria-label={`Posunout výš: ${displayName(ex)}`}
              >
                <ArrowUp aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-11 rounded-xl"
                disabled={i === exercises.length - 1}
                onClick={() => move(i, 1)}
                aria-label={`Posunout níž: ${displayName(ex)}`}
              >
                <ArrowDown aria-hidden="true" />
              </Button>
            </li>
          );
        })}
      </ol>
    </Sheet>
  );
}

/** Do another exercise instead (machine taken, pain…). */
export function ReplaceSheet({
  exercise,
  onSave,
  onClose,
}: {
  exercise: SessionExercise;
  onSave: (name: string | null) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(exercise.replacedWith ?? "");
  return (
    <Sheet title="Nahradit cvik" onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        Místo „{exercise.plan.name}“ uděláš jiný cvik. Trenér v protokolu uvidí, co jsi dělal místo plánu.
      </p>
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={120}
        placeholder="např. Leg press"
        className="h-12 rounded-xl"
        autoFocus
      />
      <div className="flex gap-2">
        {exercise.replacedWith ? (
          <Button variant="secondary" className="h-12 flex-1 rounded-2xl" onClick={() => onSave(null)}>
            Zpět na plán
          </Button>
        ) : null}
        <Button
          className="h-12 flex-1 rounded-2xl font-bold"
          disabled={!name.trim()}
          onClick={() => onSave(name.trim())}
        >
          Nahradit
        </Button>
      </div>
    </Sheet>
  );
}

/** End of workout: overall RPE and a note, or cancel the whole workout. */
export function FinishSheet({
  sessionId,
  startedAt,
  exercises,
  sets,
  unsavedCount,
  onClose,
}: {
  sessionId: string;
  startedAt: string;
  exercises: SessionExercise[];
  sets: SessionSet[];
  unsavedCount: number;
  onClose: () => void;
}) {
  const [rpe, setRpe] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const [elapsed] = useState(() => (Date.now() - Date.parse(startedAt)) / 1000);
  const done = exercises.filter((ex) => exerciseStatus(ex, sets) === "done").length;
  const left = exercises.filter((ex) => !isFinished(ex, sets)).length;

  function finish() {
    setError(null);
    startTransition(async () => {
      const result = await finishWorkout({ sessionId, sessionRpe: rpe, notes: notes.trim() || null });
      if (result && !result.ok) setError(result.error);
    });
  }

  function cancel() {
    setError(null);
    startTransition(async () => {
      const result = await abandonWorkout(sessionId);
      if (result && !result.ok) setError(result.error);
    });
  }

  return (
    <Sheet title="Dokončit trénink" onClose={onClose}>
      <dl className="grid grid-cols-3 gap-2">
        <Stat label="Čas" value={fmtClock(elapsed)} />
        <Stat label="Série" value={String(sets.length)} />
        <Stat label="Cviky hotové" value={`${done}/${exercises.length}`} />
      </dl>

      {left > 0 ? (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
          {left === 1
            ? "1 cvik není dokončený."
            : left < 5
              ? `${left} cviky nejsou dokončené.`
              : `${left} cviků není dokončených.`}{" "}
          Trenér je v protokolu uvidí jako nedokončené nebo vynechané.
        </p>
      ) : null}

      {unsavedCount > 0 ? (
        <p className="rounded-2xl border border-destructive/40 px-4 py-3 text-sm text-destructive">
          {unsavedCount === 1
            ? "1 změna se zatím neuložila."
            : unsavedCount < 5
              ? `${unsavedCount} změny se zatím neuložily.`
              : `${unsavedCount} změn se zatím neuložilo.`}{" "}
          Zavři tohle okno a klepni na „Zkusit znovu“.
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Jak těžké to celé bylo? (RPE 1–10)</span>
        <div className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRpe(rpe === value ? null : value)}
              aria-pressed={rpe === value}
              className={cn(
                "h-11 rounded-xl text-sm font-semibold transition-colors",
                rpe === value ? "bg-brand-gradient text-primary-foreground" : "bg-secondary text-muted-foreground",
              )}
            >
              {fmtNum(value)}
            </button>
          ))}
        </div>
      </div>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Poznámka pro trenéra (nepovinné)</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={2000}
          rows={3}
          placeholder="Jak to šlo, co bolelo, co bylo lehké…"
          className="rounded-xl border border-input bg-input/30 px-3 py-2.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </label>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Button onClick={finish} disabled={pending} className="h-14 rounded-2xl text-[17px] font-bold">
        <Flag aria-hidden="true" />
        {pending ? "Ukládám…" : "Uložit trénink"}
      </Button>

      <div className="border-t border-border pt-4">
        {confirmCancel ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              Trénink se zruší a vrátí do fronty. Zapsané série zůstanou v databázi, ale nepočítají se.
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" className="h-12 flex-1 rounded-2xl" onClick={() => setConfirmCancel(false)}>
                Nechat běžet
              </Button>
              <Button variant="destructive" className="h-12 flex-1 rounded-2xl" disabled={pending} onClick={cancel}>
                Zrušit trénink
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="ghost"
            className="h-11 w-full rounded-2xl text-muted-foreground"
            onClick={() => setConfirmCancel(true)}
          >
            <Trash2 aria-hidden="true" />
            Zrušit trénink bez uložení
          </Button>
        )}
      </div>
    </Sheet>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl bg-secondary px-3 py-2.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-heading text-xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}
