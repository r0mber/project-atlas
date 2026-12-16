"use client";

import { useId, useState, type ReactNode } from "react";
import { Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A label with an "i" button that opens a short explanation below it.
 * Inline panel instead of a tooltip: works with a thumb, no hover needed.
 */
export function LabelWithInfo({
  label,
  title,
  children,
  className,
}: {
  label: ReactNode;
  /** Accessible name of the button, e.g. "Co je RPE?" */
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-0.5">
        <span className={className}>{label}</span>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={title}
          className={cn(
            "-my-3 flex size-11 shrink-0 items-center justify-center rounded-full transition-colors",
            open ? "text-primary" : "text-muted-foreground",
          )}
        >
          {open ? <X className="size-4" aria-hidden="true" /> : <Info className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {open ? (
        <div
          id={panelId}
          className="rounded-xl bg-background px-3.5 py-3 text-sm leading-relaxed text-muted-foreground"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

/** Rows of "value – meaning" for a scale. */
export function ScaleList({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
      {rows.map(([value, meaning]) => (
        <div key={value} className="contents">
          <dt className="font-semibold text-foreground tabular-nums">{value}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}
