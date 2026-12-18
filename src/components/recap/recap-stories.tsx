"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { useSwipe } from "@/app/trenink/_components/use-swipe";
import type { RecapCard } from "@/lib/progress/recap";
import { cn } from "@/lib/utils";

/**
 * Recap as full-height story cards (variant A), flipped with buttons or a swipe.
 * The last card is the detailed overview (variant B), passed in as `overview`.
 */
export function RecapStories({ cards, overview, label }: { cards: RecapCard[]; overview: ReactNode; label: string }) {
  const total = cards.length + 1;
  const [index, setIndex] = useState(0);
  const go = (i: number) => setIndex(Math.max(0, Math.min(total - 1, i)));
  const swipe = useSwipe((dir) => go(dir === "left" ? index + 1 : index - 1));
  const card = cards[index];
  const last = index === total - 1;

  return (
    <section aria-label={`Rekapitulace ${label}`} className="flex flex-col gap-4" {...swipe}>
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className={cn("h-1 flex-1 rounded-full", i <= index ? "bg-primary" : "bg-muted")} />
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        Karta {index + 1} z {total}
      </p>

      {card ? (
        <div className="flex min-h-[52vh] flex-col justify-center gap-4 rounded-[24px] bg-card bg-[radial-gradient(120%_70%_at_100%_0%,color-mix(in_oklab,var(--primary)_22%,transparent)_0%,transparent_60%)] px-5 py-8">
          <span className="text-[15px] font-semibold text-primary">{card.kicker}</span>
          <span className="font-heading text-[64px] leading-[0.95] font-bold break-words text-brand-gradient md:text-[80px]">
            {card.big}
          </span>
          <span className="font-heading text-2xl leading-tight font-semibold">{card.label}</span>
          <ul className="mt-1 flex flex-col gap-2.5">
            {card.lines.map((l) => (
              <li
                key={l.k}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background/60 px-3.5 py-3 text-[15px]"
              >
                <span className="text-muted-foreground">{l.k}</span>
                <span className="text-right font-bold">{l.v}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        overview
      )}

      <div className="flex gap-2.5">
        <button
          type="button"
          onClick={() => go(index - 1)}
          disabled={index === 0}
          aria-label="Předchozí karta"
          className="flex size-13 shrink-0 items-center justify-center rounded-2xl border border-border bg-card disabled:opacity-40"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => go(last ? 0 : index + 1)}
          className="h-13 flex-1 rounded-2xl bg-brand-gradient text-base font-bold text-primary-foreground"
        >
          {last ? "Znovu od začátku" : index === total - 2 ? "Celý přehled" : "Další"}
        </button>
      </div>
      <p className="text-center text-xs text-muted-foreground">Mezi kartami jde listovat i přejetím prstem.</p>
    </section>
  );
}
