"use client";

import { useActionState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { startWorkout, type StartState } from "../../actions";

const SCALES = [
  { name: "sleep", label: "Spánek", low: "špatně", high: "výborně" },
  { name: "energy", label: "Energie", low: "bez energie", high: "nabitý" },
  { name: "soreness", label: "Svalovka", low: "nic", high: "hodně" },
] as const;

/** "How do I feel" before the workout. Goes into the protocol for the trainer. */
export function CheckInForm({ plannedId }: { plannedId: string }) {
  const [state, action, pending] = useActionState<StartState, FormData>(startWorkout, {});

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="planned_id" value={plannedId} />

      <h2 className="font-heading text-lg font-bold">Jak se cítíš?</h2>

      {SCALES.map((scale) => (
        <fieldset key={scale.name} className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">{scale.label}</legend>
          <div className="grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="relative">
                <input
                  type="radio"
                  name={scale.name}
                  value={n}
                  defaultChecked={n === 3}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "flex h-12 cursor-pointer items-center justify-center rounded-xl bg-secondary font-heading text-lg font-bold text-muted-foreground transition-colors",
                    "peer-checked:bg-brand-gradient peer-checked:text-primary-foreground peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50",
                  )}
                >
                  {n}
                </span>
              </label>
            ))}
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>1 {scale.low}</span>
            <span>5 {scale.high}</span>
          </div>
        </fieldset>
      ))}

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Něco bolí? (nepovinné)</span>
        <Input name="pain" maxLength={300} placeholder="např. trochu levé rameno" className="h-12 rounded-xl" />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Poznámka (nepovinné)</span>
        <Input name="note" maxLength={500} placeholder="stres, málo jídla, nový čas…" className="h-12 rounded-xl" />
      </label>

      {state.error ? (
        <p role="alert" className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending} className="h-14 rounded-2xl text-[17px] font-bold">
        <Play aria-hidden="true" className="fill-current" />
        {pending ? "Začínám…" : "Začít trénink"}
      </Button>
    </form>
  );
}
