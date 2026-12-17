"use client";

import { Check, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChallengeResult } from "@/lib/game/challenges";
import type { Challenge } from "@/lib/schemas/plan";

/** The coach's challenge for the current exercise (shown when due, reopened from the chip). */
export function ChallengeCard({
  challenge,
  result,
  manual,
  onClose,
  onManual,
}: {
  challenge: Challenge;
  result: ChallengeResult | null;
  manual: boolean | null;
  onClose: () => void;
  onManual: (done: boolean) => void;
}) {
  const isManual = challenge.goal.type === "manual";
  return (
    <section
      role="dialog"
      aria-label="Výzva od trenéra"
      className="animate-[challenge-rise_320ms_ease-out] rounded-[20px] bg-brand-gradient p-[1.5px]"
    >
      <div className="flex flex-col gap-3 rounded-[19px] bg-card p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/15">
            <Zap className="size-5 text-primary" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-xs font-semibold uppercase tracking-widest text-primary">
              Výzva od trenéra · +{challenge.xp} XP
            </span>
            <span className="font-heading text-lg leading-tight font-bold">{challenge.title}</span>
          </div>
          <Button variant="ghost" size="icon" className="-mt-1 -mr-1 size-11 shrink-0 rounded-full" onClick={onClose} aria-label="Zavřít">
            <X aria-hidden="true" />
          </Button>
        </div>
        <p className="text-sm">{challenge.text}</p>
        {result === "completed" ? (
          <p className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Check className="size-4" aria-hidden="true" />
            Splněno, XP připíšu po uložení tréninku.
          </p>
        ) : result === "failed" ? (
          <p className="text-sm text-muted-foreground">Tentokrát ne. Nic se neděje, plán je důležitější.</p>
        ) : null}
        {isManual ? (
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              className={cn("h-11 rounded-xl", manual === false && "ring-2 ring-primary")}
              onClick={() => onManual(false)}
            >
              Nesplnil
            </Button>
            <Button className={cn("h-11 rounded-xl font-semibold", manual === true && "ring-2 ring-primary")} onClick={() => onManual(true)}>
              <Check aria-hidden="true" />
              Splnil
            </Button>
          </div>
        ) : (
          <Button variant="secondary" className="h-11 rounded-xl" onClick={onClose}>
            Jdu na to
          </Button>
        )}
        <p className="text-xs text-muted-foreground">Pokud něco bolí, výzvu přeskoč. Nesplnění tě nic nestojí.</p>
      </div>
    </section>
  );
}
