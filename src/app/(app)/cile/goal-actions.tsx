"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Check, Pencil, RotateCcw, X } from "lucide-react";
import type { GoalStatus } from "@/lib/goals/schema";
import { cn } from "@/lib/utils";
import { changeGoalStatus } from "./actions";

/** Edit, mark achieved, drop or bring back a goal. Nothing is deleted. */
export function GoalActions({ code, status, manual }: { code: string; status: GoalStatus; manual: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const set = (next: GoalStatus) =>
    start(async () => {
      setError(null);
      const res = await changeGoalStatus(code, next);
      if (!res.ok) setError(res.error);
    });

  const button = "flex h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold disabled:opacity-50";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-1.5">
        <Link href={`/cile/novy?kod=${encodeURIComponent(code)}`} className={cn(button, "bg-secondary text-foreground")}>
          <Pencil className="size-4" aria-hidden="true" />
          Upravit
        </Link>
        {status === "active" ? (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => set("achieved")}
              className={cn(button, manual ? "bg-brand-gradient text-primary-foreground" : "bg-secondary text-foreground")}
            >
              <Check className="size-4" aria-hidden="true" />
              Splněno
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => set("dropped")}
              className={cn(button, "bg-secondary text-muted-foreground")}
            >
              <X className="size-4" aria-hidden="true" />
              Vyřadit
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => set("active")}
            className={cn(button, "bg-secondary text-foreground")}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Znovu aktivní
          </button>
        )}
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
