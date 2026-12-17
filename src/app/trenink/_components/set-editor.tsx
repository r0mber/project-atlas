"use client";

import { useState } from "react";
import { Check, Minus, Plus, StickyNote, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { SetDraft } from "@/lib/workout/logic";
import { fmtNum, parseNum } from "./format";
import { LabelWithInfo, ScaleList } from "@/components/info-hint";
import { SET_ISSUES, type SetIssue } from "@/lib/schemas/protocol";
import { SET_ISSUE_LABEL } from "@/lib/workout/skip";
import { HoldTimer } from "./hold-timer";

const RPE_VALUES = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

export type EditorValues = Omit<SetDraft, "note"> & { note: string };

/**
 * Inputs for one set: kg, reps (or seconds), RPE and a note.
 * Prefilled from the plan, so most of the time it is just "Potvrdit".
 */
export function SetEditor({
  initial,
  timed,
  perSide,
  holdTimer = false,
  submitLabel,
  onSubmit,
  onDelete,
  onCancel,
}: {
  initial: SetDraft;
  /** Hold in seconds (plank) instead of reps. */
  timed: boolean;
  perSide: boolean;
  /** Timed set about to be done: offer a stopwatch that fills in the seconds. */
  holdTimer?: boolean;
  submitLabel: string;
  onSubmit: (values: EditorValues) => void;
  onDelete?: () => void;
  onCancel?: () => void;
}) {
  const [weight, setWeight] = useState(initial.weightKg === null ? "" : fmtNum(initial.weightKg));
  const [amount, setAmount] = useState(() => {
    const value = timed ? initial.durationS : initial.reps;
    return value === null ? "" : String(value);
  });
  const [rpe, setRpe] = useState<number | null>(initial.rpe);
  const [note, setNote] = useState(initial.note);
  const [showNote, setShowNote] = useState(initial.note !== "");
  const [issues, setIssues] = useState<SetIssue[]>(initial.issues);
  const [showIssues, setShowIssues] = useState(initial.issues.length > 0);
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const weightKg = parseNum(weight);
    const value = parseNum(amount);
    if (weightKg !== null && (Number.isNaN(weightKg) || weightKg < 0 || weightKg > 500)) {
      return setError("Váha musí být číslo od 0 do 500 kg.");
    }
    if (value === null || Number.isNaN(value) || value < 0 || !Number.isInteger(value)) {
      return setError(timed ? "Zadej čas v sekundách." : "Zadej počet opakování.");
    }
    setError(null);
    onSubmit({
      weightKg,
      reps: timed ? null : value,
      durationS: timed ? value : null,
      rpe,
      note: note.trim(),
      issues,
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {timed && holdTimer ? (
        <HoldTimer targetS={initial.durationS} onStop={(seconds) => setAmount(String(seconds))} />
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Stepper
          label="Kg"
          value={weight}
          onChange={setWeight}
          step={2.5}
          decimal
          placeholder="vlastní"
        />
        <Stepper
          label={timed ? "Sekundy" : perSide ? "Opak. / strana" : "Opakování"}
          value={amount}
          onChange={setAmount}
          step={timed ? 5 : 1}
        />
      </div>

      <div className="flex flex-col gap-2">
        <LabelWithInfo
          label="RPE (nepovinné)"
          title="Co je RPE?"
          className="text-xs font-semibold text-muted-foreground"
        >
          <p>
            RPE říká, jak těžká byla série. Po sérii si řekni: kolik opakování bych ještě zvládl se správnou
            technikou?
          </p>
          <ScaleList
            rows={[
              ["10", "už ani jedno, maximum"],
              ["9,5", "možná ještě jedno, spíš ne"],
              ["9", "ještě 1 opakování v zásobě"],
              ["8,5", "1 až 2 v zásobě"],
              ["8", "ještě 2 v zásobě"],
              ["7,5", "2 až 3 v zásobě"],
              ["7", "ještě 3 v zásobě"],
              ["6", "4 a víc, lehké"],
            ]}
          />
          <p className="mt-2">Nevíš? Nech prázdné. Trenér podle RPE ladí váhy na příště.</p>
        </LabelWithInfo>
        <div data-no-swipe className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {RPE_VALUES.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRpe(rpe === value ? null : value)}
              aria-pressed={rpe === value}
              className={cn(
                "h-11 min-w-12 shrink-0 rounded-xl px-2.5 text-sm font-semibold transition-colors",
                rpe === value ? "bg-brand-gradient text-primary-foreground" : "bg-secondary text-muted-foreground",
              )}
            >
              {fmtNum(value)}
            </button>
          ))}
        </div>
      </div>

      {showIssues ? (
        <div className="flex flex-col gap-2">
          <LabelWithInfo
            label="Problém v sérii"
            title="Kdy označit problém?"
            className="text-xs font-semibold text-muted-foreground"
          >
            <p>
              Když série neprošla čistě. Trenér tak rozliší, jestli RPE 10 bylo poctivé maximum, nebo už to nešlo
              technicky správně.
            </p>
            <ScaleList
              rows={[
                ["Nedotažené", "poslední opakování jsem nedokončil celé"],
                ["Spotter", "někdo mi pomohl činku dostat nahoru"],
                ["Technika", "opakování prošlo, ale technika se rozpadla"],
              ]}
            />
          </LabelWithInfo>
          <div className="flex flex-wrap gap-1.5">
            {SET_ISSUES.map((issue) => {
              const on = issues.includes(issue);
              return (
                <button
                  key={issue}
                  type="button"
                  onClick={() => setIssues(on ? issues.filter((i) => i !== issue) : [...issues, issue])}
                  aria-pressed={on}
                  className={cn(
                    "h-11 rounded-xl px-3 text-sm font-semibold transition-colors",
                    on ? "bg-destructive/20 text-destructive ring-1 ring-destructive/60" : "bg-secondary text-muted-foreground",
                  )}
                >
                  {SET_ISSUE_LABEL[issue]}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-x-2">
      {!showIssues ? (
        <button
          type="button"
          onClick={() => setShowIssues(true)}
          className="flex h-11 w-fit items-center gap-2 rounded-full pr-3 text-sm text-muted-foreground"
        >
          <TriangleAlert className="size-4" aria-hidden="true" />
          Problém v sérii
        </button>
      ) : null}
      {showNote ? (
        <Input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          placeholder="Poznámka k sérii"
          className="h-12 rounded-xl"
          autoFocus={initial.note === ""}
        />
      ) : (
        <button
          type="button"
          onClick={() => setShowNote(true)}
          className="flex h-11 w-fit items-center gap-2 rounded-full pr-3 text-sm text-muted-foreground"
        >
          <StickyNote className="size-4" aria-hidden="true" />
          Přidat poznámku
        </button>
      )}
      </div>

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex gap-2">
        {onDelete ? (
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="size-14 rounded-2xl text-destructive"
            onClick={onDelete}
            aria-label="Smazat sérii"
          >
            <Trash2 aria-hidden="true" />
          </Button>
        ) : null}
        {onCancel ? (
          <Button type="button" variant="secondary" className="h-14 rounded-2xl px-5 text-base" onClick={onCancel}>
            Zpět
          </Button>
        ) : null}
        <Button type="button" onClick={submit} className="h-14 flex-1 rounded-2xl text-[17px] font-bold">
          <Check aria-hidden="true" className="size-5" />
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}

function Stepper({
  label,
  value,
  onChange,
  step,
  decimal = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  step: number;
  decimal?: boolean;
  placeholder?: string;
}) {
  function bump(direction: 1 | -1) {
    const current = parseNum(value);
    const base = current === null || Number.isNaN(current) ? 0 : current;
    const next = Math.max(0, Math.round((base + direction * step) * 100) / 100);
    onChange(decimal ? fmtNum(next) : String(next));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <div className="flex items-stretch overflow-hidden rounded-2xl bg-secondary">
        <button
          type="button"
          onClick={() => bump(-1)}
          className="flex w-12 shrink-0 items-center justify-center text-muted-foreground active:bg-muted"
          aria-label={`${label} méně`}
        >
          <Minus className="size-5" aria-hidden="true" />
        </button>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          inputMode={decimal ? "decimal" : "numeric"}
          placeholder={placeholder}
          aria-label={label}
          className="h-16 w-full min-w-0 bg-transparent text-center font-heading text-[28px] font-bold outline-none placeholder:text-base placeholder:font-normal placeholder:text-muted-foreground"
        />
        <button
          type="button"
          onClick={() => bump(1)}
          className="flex w-12 shrink-0 items-center justify-center text-muted-foreground active:bg-muted"
          aria-label={`${label} více`}
        >
          <Plus className="size-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
