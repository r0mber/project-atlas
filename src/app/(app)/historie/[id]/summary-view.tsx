"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Equal } from "lucide-react";
import { useSwipe } from "@/app/trenink/_components/use-swipe";
import { cn } from "@/lib/utils";
import type { Baseline, Direction, SummaryTile, Versus, WorkoutSummary } from "@/lib/workout/summary";

const ORDER: Baseline[] = ["last", "avg"];

const TONE: Record<Direction, string> = {
  up: "text-primary",
  down: "text-warning",
  same: "text-muted-foreground",
  info: "text-muted-foreground",
};

/** Overview after a finished workout; swipe (or tap the switch) between last time and the 6-week average. */
export function SummaryView({ summary }: { summary: WorkoutSummary }) {
  const [baseline, setBaseline] = useState<Baseline>("last");
  const swipe = useSwipe((dir) => setBaseline(dir === "left" ? "avg" : "last"));
  const info = summary.baselines[baseline];

  return (
    <section className="flex flex-col gap-3" aria-label="Přehled tréninku" {...swipe}>
      <div className="flex flex-col gap-1.5">
        <div role="tablist" aria-label="Srovnat s" className="grid grid-cols-2 gap-1 rounded-2xl bg-card p-1">
          {ORDER.map((b) => (
            <button
              key={b}
              type="button"
              role="tab"
              aria-selected={baseline === b}
              onClick={() => setBaseline(b)}
              className={cn(
                "min-h-11 rounded-xl text-sm font-semibold transition-colors",
                baseline === b ? "bg-brand-gradient text-primary-foreground" : "text-muted-foreground",
              )}
            >
              {summary.baselines[b].title}
            </button>
          ))}
        </div>
        <p className="px-1 text-xs text-muted-foreground">Srovnání: {info.detail} · přepni i přejetím prstem</p>
      </div>

      <dl className="grid grid-cols-2 gap-2">
        {summary.tiles.map((t) => (
          <Tile key={t.label} tile={t} baseline={baseline} />
        ))}
      </dl>

      {summary.rows.length ? (
        <div className="flex flex-col rounded-3xl bg-card px-4 pt-1.5 pb-2">
          <div className="flex items-baseline justify-between gap-3 py-2.5">
            <h2 className="font-heading text-lg font-bold">
              {baseline === "last" ? "Proti minule" : "Proti průměru 6 týdnů"}
            </h2>
            <span className="text-xs text-muted-foreground">nejlepší série</span>
          </div>
          <ul className="flex flex-col">
            {summary.rows.map((row) => {
              const vs = row.vs[baseline];
              return (
                <li
                  key={row.name}
                  className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-border py-2"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="text-sm">{row.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {row.today}
                      {vs ? ` (${vs.ref})` : row.first ? " · poprvé" : " · za 6 týdnů nebylo"}
                    </span>
                  </span>
                  {vs ? <Delta vs={vs} /> : <span className="text-xs text-muted-foreground">{row.first ? "nový" : "–"}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <dl className="grid grid-cols-3 gap-2">
        {summary.small.map((t) => (
          <Tile key={t.label} tile={t} baseline={baseline} small />
        ))}
      </dl>
    </section>
  );
}

function Tile({ tile, baseline, small }: { tile: SummaryTile; baseline: Baseline; small?: boolean }) {
  const vs = tile.vs[baseline];
  const compares = tile.vs.last !== null || tile.vs.avg !== null;
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-2xl bg-card px-3.5 py-3">
      <dt className="text-xs text-muted-foreground">{tile.label}</dt>
      <dd className={cn("font-heading font-bold tabular-nums", small ? "text-lg" : "text-[22px]")}>{tile.value}</dd>
      {vs ? (
        <dd className={cn("text-xs font-semibold", TONE[vs.dir])}>
          {vs.delta}
          <span className="block font-normal text-muted-foreground">{vs.ref}</span>
        </dd>
      ) : tile.note ? (
        <dd className="truncate text-xs text-muted-foreground">{tile.note}</dd>
      ) : compares || !small ? (
        <dd className="text-xs text-muted-foreground">není s čím srovnat</dd>
      ) : null}
    </div>
  );
}

function Delta({ vs }: { vs: Versus }) {
  const Icon = vs.dir === "up" ? ArrowUp : vs.dir === "down" ? ArrowDown : vs.dir === "same" ? Equal : null;
  return (
    <span className={cn("flex items-center gap-1 text-right text-xs font-bold whitespace-nowrap", TONE[vs.dir])}>
      {Icon ? <Icon className="size-3.5" aria-hidden="true" /> : null}
      {vs.delta.replace("= ", "")}
    </span>
  );
}
