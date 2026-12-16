"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SkipReason } from "@/lib/schemas/protocol";
import { SKIP_REASON_LABEL } from "@/lib/workout/skip";
import { Sheet } from "./sheet";

export type SkipChoice = { reason: SkipReason; note: string; allRemaining: boolean };

/**
 * Skip an exercise or a set, with the reason the trainer will see.
 * For sets, `remaining` > 1 offers to skip all sets left on the exercise.
 */
export function SkipSheet({
  title,
  description,
  remaining = 0,
  submitLabel,
  onSave,
  onClose,
}: {
  title: string;
  description: string;
  remaining?: number;
  submitLabel: string;
  onSave: (choice: SkipChoice) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<SkipReason | null>(null);
  const [note, setNote] = useState("");
  const [allRemaining, setAllRemaining] = useState(false);

  return (
    <Sheet title={title} onClose={onClose}>
      <p className="text-sm text-muted-foreground">{description}</p>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">Proč?</legend>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(SKIP_REASON_LABEL) as SkipReason[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              aria-pressed={reason === r}
              className={cn(
                "flex min-h-12 items-center justify-center rounded-xl px-3 text-sm font-semibold transition-colors",
                reason === r ? "bg-brand-gradient text-primary-foreground" : "bg-secondary text-muted-foreground",
              )}
            >
              {SKIP_REASON_LABEL[r]}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">
          Poznámka pro trenéra {reason === "other" || reason === "pain" ? "" : "(nepovinné)"}
        </span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          rows={2}
          placeholder={reason === "pain" ? "Co a jak bolí…" : "Co se stalo…"}
          className="rounded-xl border border-input bg-input/30 px-3 py-2.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </label>

      {remaining > 1 ? (
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-secondary px-4">
          <input
            type="checkbox"
            checked={allRemaining}
            onChange={(e) => setAllRemaining(e.target.checked)}
            className="size-5 accent-primary"
          />
          <span className="text-sm">
            Vynechat všechny zbývající série ({remaining})
          </span>
        </label>
      ) : null}

      <Button
        className="h-12 rounded-2xl font-bold"
        disabled={!reason || (reason === "other" && !note.trim())}
        onClick={() => reason && onSave({ reason, note: note.trim(), allRemaining })}
      >
        {allRemaining ? `Vynechat ${remaining} ${remaining < 5 ? "série" : "sérií"}` : submitLabel}
      </Button>
    </Sheet>
  );
}
