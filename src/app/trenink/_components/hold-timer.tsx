"use client";

import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw, Square, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fmtClock } from "./format";
import { beep, primeAudio, useNow } from "./rest-timer";

/** Seconds to get into position (plank) before the clock starts. */
const LEAD_IN_S = 5;

/** `timing`: before `startedAt` it is the lead-in, after it the clock runs. */
type Phase = { kind: "idle" } | { kind: "timing"; startedAt: number } | { kind: "stopped"; seconds: number };

/**
 * Stopwatch for timed sets (plank, hold): 5 s to get into position, then it counts up,
 * beeps and vibrates at the planned time and keeps going. Stop writes the seconds into the set.
 */
export function HoldTimer({ targetS, onStop }: { targetS: number | null; onStop: (seconds: number) => void }) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const now = useNow(phase.kind === "timing", 200);
  const leadIn = phase.kind === "timing" && now < phase.startedAt;
  const running = phase.kind === "timing" && !leadIn;

  // Lead-in over: short signal that the clock is running.
  const started = useRef<number | null>(null);
  useEffect(() => {
    if (phase.kind !== "timing" || !running || started.current === phase.startedAt) return;
    started.current = phase.startedAt;
    navigator.vibrate?.(200);
    beep();
  }, [phase, running]);

  const elapsed = running ? Math.max(0, Math.floor((now - phase.startedAt) / 1000)) : 0;
  const reached = targetS !== null && elapsed >= targetS;

  // Signal the planned time once.
  const signalled = useRef<number | null>(null);
  useEffect(() => {
    if (phase.kind !== "timing" || !reached || signalled.current === phase.startedAt) return;
    signalled.current = phase.startedAt;
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    beep();
  }, [phase, reached]);

  function start() {
    primeAudio();
    setPhase({ kind: "timing", startedAt: Date.now() + LEAD_IN_S * 1000 });
  }

  function stop() {
    if (phase.kind !== "timing") return;
    const seconds = Math.max(1, Math.round((Date.now() - phase.startedAt) / 1000));
    setPhase({ kind: "stopped", seconds });
    onStop(seconds);
  }

  if (phase.kind === "idle" || phase.kind === "stopped") {
    return (
      <Button
        type="button"
        variant="secondary"
        className="h-14 rounded-2xl text-base font-semibold"
        onClick={start}
      >
        {phase.kind === "stopped" ? (
          <>
            <RotateCcw aria-hidden="true" className="size-5" />
            Změřeno {fmtClock(phase.seconds)} · měřit znovu
          </>
        ) : (
          <>
            <Play aria-hidden="true" className="size-5 text-primary" />
            Spustit časovač{targetS !== null ? ` · cíl ${fmtClock(targetS)}` : ""}
          </>
        )}
      </Button>
    );
  }

  if (leadIn) {
    const left = Math.max(1, Math.ceil((phase.startedAt - now) / 1000));
    return (
      <div role="timer" className="flex items-center gap-3 rounded-3xl bg-secondary p-4">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs font-semibold text-muted-foreground">Zaujmi pozici</span>
          <span className="font-heading text-[48px] leading-none font-bold tabular-nums" suppressHydrationWarning>
            {left}
          </span>
        </div>
        <Button
          type="button"
          className="h-12 rounded-2xl px-5 text-base font-bold"
          onClick={() => setPhase({ kind: "timing", startedAt: Date.now() })}
        >
          Teď
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="h-12 rounded-2xl px-3 text-muted-foreground"
          onClick={() => setPhase({ kind: "idle" })}
        >
          Zrušit
        </Button>
      </div>
    );
  }

  const progress = targetS ? Math.min(1, elapsed / targetS) : 0;
  return (
    <div
      role="timer"
      aria-live={reached ? "assertive" : "off"}
      className={cn(
        "flex flex-col gap-3 rounded-3xl p-4 transition-colors",
        reached ? "bg-primary/15 ring-1 ring-primary/60" : "bg-secondary",
      )}
    >
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className={cn("text-xs font-semibold", reached ? "text-primary" : "text-muted-foreground")}>
            {reached ? "Cíl splněn, můžeš dál" : targetS !== null ? `Výdrž · cíl ${fmtClock(targetS)}` : "Výdrž"}
          </span>
          <span className="flex items-center gap-2 font-heading text-[48px] leading-none font-bold tabular-nums" suppressHydrationWarning>
            <Timer className={cn("size-7", reached ? "text-primary" : "text-muted-foreground")} aria-hidden="true" />
            {fmtClock(elapsed)}
          </span>
        </div>
        <Button type="button" className="h-14 rounded-2xl px-6 text-[17px] font-bold" onClick={stop}>
          <Square aria-hidden="true" className="size-4 fill-current" />
          Stop
        </Button>
      </div>
      {targetS ? (
        <div className="h-1.5 overflow-hidden rounded-full bg-background/60">
          <div
            className="h-full rounded-full bg-brand-gradient transition-[width] duration-200 ease-linear"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}
