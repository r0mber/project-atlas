"use client";

import { useState, useTransition } from "react";
import { Flag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { exerciseStatus, isFinished, setsOf } from "@/lib/workout/logic";
import type { SessionExercise, SessionSet } from "@/lib/workout/types";
import { abandonWorkout, finishWorkout } from "../actions";
import { fmtClock } from "./format";
import { Sheet } from "./sheet";
import { SessionRpePicker } from "@/components/session-rpe-picker";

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
  const doneSets = sets.filter((s) => !s.skipped).length;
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
        <Stat label="Série" value={String(doneSets)} />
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

      <SessionRpePicker value={rpe} onChange={setRpe} />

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
              Trénink se smaže i se zapsanými sériemi a vrátí se do fronty. Nejde to vrátit.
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
