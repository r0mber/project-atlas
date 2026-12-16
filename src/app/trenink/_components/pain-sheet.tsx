"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "./sheet";

/** Pain during this exercise, so the trainer knows where it hurt (not just "something hurts" in the check-in). */
export function PainSheet({
  exerciseName,
  initial,
  onSave,
  onClose,
}: {
  exerciseName: string;
  initial: string;
  onSave: (pain: string | null) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial);
  return (
    <Sheet title="Bolest u cviku" onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        Co bolí nebo píchlo při „{exerciseName}“? Trenér to uvidí v protokolu přímo u tohoto cviku.
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={300}
        rows={3}
        autoFocus
        placeholder="např. píchlo v levém rameni ve spodní fázi"
        className="rounded-xl border border-input bg-input/30 px-3 py-2.5 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      />
      <div className="flex gap-2">
        {initial ? (
          <Button variant="secondary" className="h-12 flex-1 rounded-2xl" onClick={() => onSave(null)}>
            Odebrat
          </Button>
        ) : null}
        <Button className="h-12 flex-1 rounded-2xl font-bold" disabled={!text.trim()} onClick={() => onSave(text.trim())}>
          Uložit
        </Button>
      </div>
    </Sheet>
  );
}
