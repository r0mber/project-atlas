"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Check, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveBodyWeight } from "../actions";

/** Enter today's body weight outside a workout. */
export function WeightEntry({ lastKg }: { lastKg: number | null }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [pending, start] = useTransition();

  function submit(e: FormEvent) {
    e.preventDefault();
    const kg = Number(value.replace(",", ".").trim());
    if (!value.trim() || !Number.isFinite(kg)) {
      setError("Zadej číslo, třeba 82,4.");
      return;
    }
    setError(null);
    start(async () => {
      const res = await saveBodyWeight(kg);
      if (res.ok) {
        setSaved(Math.round(kg * 10) / 10);
        setValue("");
      } else setError(res.error);
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1.5">
      <label htmlFor="weight-today" className="text-sm font-semibold">
        Dnešní váha
      </label>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            id="weight-today"
            inputMode="decimal"
            autoComplete="off"
            placeholder={lastKg !== null ? String(lastKg).replace(".", ",") : "např. 82,4"}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setSaved(null);
            }}
            aria-invalid={error ? true : undefined}
            className="h-11 w-full rounded-xl border border-input bg-secondary px-3 pr-10 text-base tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive"
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">kg</span>
        </div>
        <Button type="submit" disabled={pending} className="h-11 rounded-xl px-4">
          <Scale className="size-4" aria-hidden="true" />
          {pending ? "Ukládám…" : "Zapsat"}
        </Button>
      </div>
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : saved !== null ? (
        <p className="flex items-center gap-1 text-xs text-success">
          <Check className="size-3.5" aria-hidden="true" />
          Uloženo {String(saved).replace(".", ",")} kg. Další zápis dnes ho přepíše.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">Jeden zápis za den, pozdější ho přepíše. Váha z check-inu se počítá taky.</p>
      )}
    </form>
  );
}
