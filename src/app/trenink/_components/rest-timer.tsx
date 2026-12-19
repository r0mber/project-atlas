"use client";

import { useEffect, useRef, useState } from "react";
import { BellRing, Minus, Plus, SkipForward, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { saveVoiceSettings, speak, useVoiceSettings } from "@/lib/voice";
import { fmtClock } from "./format";

export type Rest = {
  startedAt: number;
  endsAt: number;
  label: string;
  /** Exercise that comes after this rest (picked when the rest started); the voice cue names it. */
  nextExerciseId?: string;
};

/** Current time, ticking while `active`. */
export function useNow(active: boolean, intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, intervalMs);
    // Timers sleep in a background tab; catch up right away when the app comes back.
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [active, intervalMs]);
  return now;
}

/** Keeps the screen on during the workout (so the rest timer can vibrate). */
export function useWakeLock() {
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        if (document.visibilityState !== "visible") return;
        lock = await navigator.wakeLock.request("screen");
        if (cancelled) await lock.release();
      } catch {
        // Not allowed (battery saver etc.); the app still works.
      }
    };
    request();
    document.addEventListener("visibilitychange", request);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", request);
      lock?.release().catch(() => {});
    };
  }, []);
}

/** Short double beep. The AudioContext must be created from a tap, see `primeAudio`. */
let audio: AudioContext | null = null;

export function primeAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume().catch(() => {});
  } catch {
    audio = null;
  }
}

export function beep() {
  if (!audio) return;
  const start = audio.currentTime;
  [0, 0.25].forEach((offset) => {
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.3, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.18);
    osc.connect(gain).connect(audio!.destination);
    osc.start(start + offset);
    osc.stop(start + offset + 0.2);
  });
}

/**
 * Rest countdown fixed at the bottom. Reads out what comes next a few seconds
 * before the end (voice cue, can be muted here or in Settings), vibrates and
 * beeps at zero, then shows "Jdeme na to" and lets you dismiss it.
 */
export function RestTimer({
  rest,
  cue,
  onAdd,
  onSkip,
}: {
  rest: Rest;
  /** Builds the spoken text for a given lead time; null = nothing to announce. */
  cue: ((leadS: number) => string) | null;
  /** Moves the end by `seconds` (negative = shorter). */
  onAdd: (seconds: number) => void;
  onSkip: () => void;
}) {
  const voice = useVoiceSettings();
  const now = useNow(true, 250);
  const left = Math.ceil((rest.endsAt - now) / 1000);
  const total = Math.max(1, (rest.endsAt - rest.startedAt) / 1000);
  const done = left <= 0;
  const progress = done ? 1 : 1 - left / total;

  // Signal once per rest, keyed by its end time (+30 s moves the end).
  const signalled = useRef<number | null>(null);
  useEffect(() => {
    if (!done || signalled.current === rest.endsAt) return;
    signalled.current = rest.endsAt;
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    beep();
  }, [done, rest.endsAt]);

  // Voice cue once per rest end, when the countdown reaches the lead time.
  // Skipped for rests too short to be worth it and right after a reload near the end.
  const spoken = useRef<number | null>(null);
  const shouldSpeak = voice.on && !!cue && left <= voice.leadS && left > 1 && total >= voice.leadS + 5;
  useEffect(() => {
    if (!shouldSpeak || !cue || spoken.current === rest.endsAt) return;
    spoken.current = rest.endsAt;
    speak(cue(voice.leadS));
  }, [shouldSpeak, cue, rest.endsAt, voice.leadS]);

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
      <div
        role="timer"
        aria-live={done ? "assertive" : "off"}
        className="mx-auto flex max-w-xl flex-col gap-3 overflow-hidden rounded-3xl border border-border bg-nav p-4 shadow-2xl shadow-black/60"
      >
        <div className="flex items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-xs font-semibold text-muted-foreground">
              {done ? "Pauza skončila" : `Pauza · ${rest.label}`}
            </span>
            <span className="font-heading text-[40px] leading-none font-bold tabular-nums" suppressHydrationWarning>
              {done ? (
                <span className="flex items-center gap-2 text-[28px] text-primary">
                  <BellRing className="size-7" aria-hidden="true" />
                  Jdeme na to
                </span>
              ) : (
                fmtClock(left)
              )}
            </span>
          </div>
          {done ? (
            <Button variant="secondary" className="h-12 rounded-2xl px-5 text-base" onClick={onSkip}>
              OK
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                size="icon"
                className={cn("size-12 rounded-2xl", voice.on ? "text-primary" : "text-muted-foreground")}
                onClick={() => saveVoiceSettings({ on: !voice.on })}
                aria-label={voice.on ? "Vypnout hlasové hlášení" : "Zapnout hlasové hlášení"}
                aria-pressed={voice.on}
              >
                {voice.on ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
              </Button>
              <Button
                variant="secondary"
                size="icon"
                className="size-12 rounded-2xl"
                onClick={onSkip}
                aria-label="Přeskočit pauzu"
              >
                <SkipForward aria-hidden="true" />
              </Button>
            </>
          )}
        </div>
        {done ? null : (
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              className="h-11 rounded-2xl text-base tabular-nums"
              onClick={() => onAdd(-10)}
              aria-label="Zkrátit pauzu o 10 sekund"
            >
              <Minus aria-hidden="true" />
              10 s
            </Button>
            <Button
              variant="secondary"
              className="h-11 rounded-2xl text-base tabular-nums"
              onClick={() => onAdd(30)}
              aria-label="Prodloužit pauzu o 30 sekund"
            >
              <Plus aria-hidden="true" />
              30 s
            </Button>
          </div>
        )}
        <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-brand-gradient transition-[width] duration-300 ease-linear"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
