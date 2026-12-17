"use client";

import { useState, useTransition } from "react";
import { Check, Pause, Play, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { MUSCLE_GROUPS } from "@/lib/exercises/catalog";
import { saveGameSettings, setWeekPause } from "../actions";

type Props = {
  weeklyTarget: number;
  enabled: boolean;
  hiddenGroups: string[];
  pausedThisWeek: boolean;
  pausesUsed: number;
  maxPauses: number;
};

const GROUPS = Object.entries(MUSCLE_GROUPS).filter(([key]) => key !== "full_body");

export function GameSettings(props: Props) {
  const [target, setTarget] = useState(props.weeklyTarget);
  const [enabled, setEnabled] = useState(props.enabled);
  const [hidden, setHidden] = useState<string[]>(props.hiddenGroups);
  const [paused, setPaused] = useState(props.pausedThisWeek);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  function save(next: { weekly_target?: number; game_enabled?: boolean; hidden_groups?: string[] }) {
    const value = {
      weekly_target: next.weekly_target ?? target,
      game_enabled: next.game_enabled ?? enabled,
      hidden_groups: next.hidden_groups ?? hidden,
    };
    setTarget(value.weekly_target);
    setEnabled(value.game_enabled);
    setHidden(value.hidden_groups);
    setSaved(false);
    start(async () => {
      const res = await saveGameSettings(value);
      setError(res.ok ? null : res.error);
      setSaved(res.ok);
    });
  }

  function togglePause() {
    const next = !paused;
    setSaved(false);
    start(async () => {
      const res = await setWeekPause(next);
      if (res.ok) setPaused(next);
      setError(res.ok ? null : res.error);
      setSaved(res.ok);
    });
  }

  return (
    <section id="hra" className="mb-4 flex scroll-mt-20 flex-col gap-5 rounded-[20px] border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <Trophy className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <h2 className="flex-1 font-heading text-lg font-semibold">Hra</h2>
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {pending ? "Ukládám…" : saved ? "Uloženo" : ""}
        </span>
      </div>

      <label className="flex min-h-11 items-center gap-3">
        <span className="flex flex-1 flex-col">
          <span className="font-semibold">Zobrazovat XP, úrovně a odznaky</span>
          <span className="text-xs text-muted-foreground">Vypnutím se nic nesmaže, jen se schová.</span>
        </span>
        <input
          type="checkbox"
          className="size-6 accent-[var(--primary)]"
          checked={enabled}
          onChange={(e) => save({ game_enabled: e.target.checked })}
        />
      </label>

      <div className="flex flex-col gap-2">
        <span className="font-semibold">Týdenní cíl</span>
        <span className="text-xs text-muted-foreground">Kolik tréninků týdně drží sérii. Mění se hned i zpětně.</span>
        <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Týdenní cíl">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={target === n}
              onClick={() => save({ weekly_target: n })}
              className={cn(
                "h-11 rounded-xl border text-base font-semibold",
                target === n ? "border-transparent bg-brand-gradient text-primary-foreground" : "border-border bg-muted/40",
              )}
            >
              {n}×
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="font-semibold">Pauza tento týden</span>
        <span className="text-xs text-muted-foreground">
          Nemoc nebo dovolená: série se nepřeruší ani neroste. Použito {props.pausesUsed + (paused && !props.pausedThisWeek ? 1 : 0) - (!paused && props.pausedThisWeek ? 1 : 0)} z {props.maxPauses} za 12 týdnů.
        </span>
        <button
          type="button"
          onClick={togglePause}
          disabled={pending}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-xl border font-semibold",
            paused ? "border-primary text-primary" : "border-border bg-muted/40",
          )}
        >
          {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
          {paused ? "Zrušit pauzu" : "Dát si pauzu"}
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <span className="font-semibold">Partie ve hře</span>
        <span className="text-xs text-muted-foreground">Odškrtnuté partie se nehlídají jako zanedbané a nepočítají do Symetrie.</span>
        <div className="flex flex-wrap gap-2">
          {GROUPS.map(([key, label]) => {
            const on = !hidden.includes(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => save({ hidden_groups: on ? [...hidden, key] : hidden.filter((g) => g !== key) })}
                className={cn(
                  "flex h-11 items-center gap-1.5 rounded-full border px-4 text-sm",
                  on ? "border-primary/60 text-foreground" : "border-border text-muted-foreground line-through",
                )}
              >
                {on ? <Check className="size-4 text-primary" aria-hidden="true" /> : null}
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {error ? <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
    </section>
  );
}
