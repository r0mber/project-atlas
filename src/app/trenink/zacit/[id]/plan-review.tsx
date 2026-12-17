"use client";

import { useState } from "react";
import { ChevronRight, GripVertical, Unlink2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { linkedWithNext, type GroupChanges } from "@/lib/workout/logic";
import { ROW_GAP, useDragList } from "../../_components/use-drag-list";
import { CheckInForm } from "./checkin-form";

export type PlanRow = {
  /** Plan index as a string (list key). */
  id: string;
  planIndex: number;
  /** Superset letter as planned (null = none). */
  planGroup: string | null;
  group: string | null;
  name: string;
  cardio: boolean;
  /** "3 × 8 · 60 kg". */
  today: string;
  /** "60 kg × 8, 8, 7" from the last workout with this exercise. */
  last: string | null;
};

/**
 * Before the workout: 1) go through the plan (today vs. last time), reorder it and join / split
 * supersets the same way as in the workout overview, 2) how do I feel, 3) start.
 */
export function PlanReview({ plannedId, rows: initial }: { plannedId: string; rows: PlanRow[] }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [rows, setRows] = useState(initial);
  const { list, drag, link, unlink, rowRef, rowStyle, handleProps } = useDragList({
    items: rows,
    onReorder: setRows,
    onGroups: (changes: GroupChanges) =>
      setRows((prev) => prev.map((r) => (changes.has(r.id) ? { ...r, group: changes.get(r.id) ?? null } : r))),
  });

  const changed = rows.some((r, i) => r.planIndex !== i || r.group !== r.planGroup);
  // null = as planned; "" = split from the planned superset.
  const layout = changed
    ? JSON.stringify(
        rows.map((r) => ({ plan_index: r.planIndex, superset: r.group === r.planGroup ? null : (r.group ?? "") })),
      )
    : undefined;

  return (
    <div className="flex flex-col gap-5">
      <ol className="flex gap-1.5 text-xs font-semibold" aria-label="Kroky">
        {["Plán", "Jak se cítím", "Start"].map((label, i) => (
          <li
            key={label}
            aria-current={step === i + 1 ? "step" : undefined}
            className={cn("flex flex-1 flex-col gap-1.5", i + 1 <= step ? "text-primary" : "text-muted-foreground")}
          >
            <span className={cn("h-1 rounded-full", i + 1 <= step ? "bg-brand-gradient" : "bg-muted")} aria-hidden="true" />
            {i + 1} {label}
          </li>
        ))}
      </ol>

      {step === 1 ? (
        <>
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-lg font-bold">Plán vs. minule</h2>
            <p className="text-sm text-muted-foreground">
              Za úchyt vlevo cvik přesuneš. Když ho podržíš nad jiným cvikem a pustíš, spojí se do supersérie.
            </p>
          </div>

          <ol className="flex flex-col" style={{ gap: ROW_GAP }}>
            {list.map((r, i) => {
              const dragging = drag?.id === r.id;
              const target = link?.id === r.id ? link : null;
              const linkedDown = linkedWithNext(list, i);
              return (
                <li key={r.id} ref={rowRef(r.id)} style={rowStyle(r.id)} className={cn("relative", dragging && "z-30")}>
                  <div
                    className={cn(
                      "flex items-start gap-1 rounded-[18px] border border-border bg-card py-2 pr-3 pl-1 transition-colors",
                      r.group && "border-l-4 border-l-info",
                      target && (target.armed ? "border-info bg-info/15 ring-2 ring-info" : "ring-1 ring-info/50"),
                      dragging && "scale-[1.02] shadow-2xl shadow-black/60",
                    )}
                  >
                    <button
                      type="button"
                      {...handleProps(r.id, i)}
                      aria-label={`Přesunout: ${r.name} (šipky nahoru a dolů)`}
                      className={cn(
                        "flex size-11 shrink-0 touch-none items-center justify-center rounded-xl text-muted-foreground select-none",
                        dragging ? "cursor-grabbing text-primary" : "cursor-grab",
                      )}
                    >
                      <GripVertical aria-hidden="true" className="size-5" />
                    </button>
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={cn("font-semibold", r.cardio && "text-info")}>
                          <span className="mr-1.5 font-heading text-sm text-muted-foreground">{i + 1}</span>
                          {r.name}
                        </span>
                        {target?.armed ? (
                          <span className="shrink-0 text-xs font-semibold text-info">pusť = supersérie</span>
                        ) : r.group ? (
                          <span className="shrink-0 rounded-full bg-info/15 px-2 py-0.5 text-[11px] font-bold text-info">
                            Supersérie {r.group}
                          </span>
                        ) : null}
                      </div>
                      <dl className="grid grid-cols-[3.5rem_1fr] gap-y-0.5 text-sm">
                        <dt className="font-semibold text-primary">Dnes</dt>
                        <dd>{r.today}</dd>
                        <dt className="text-muted-foreground">Minule</dt>
                        <dd className="text-muted-foreground">{r.last ?? "ještě nebylo"}</dd>
                      </dl>
                    </div>
                  </div>
                  {linkedDown && !drag ? (
                    <button
                      type="button"
                      onClick={() => unlink(i)}
                      aria-label={`Rozpojit supersérii: ${r.name} a ${list[i + 1].name}`}
                      className="absolute bottom-0 left-1/2 z-20 flex size-11 -translate-x-1/2 translate-y-[calc(50%+4px)] items-center justify-center"
                    >
                      <span className="flex size-7 items-center justify-center rounded-full bg-background text-info ring-1 ring-info/60">
                        <Unlink2 className="size-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ol>

          {changed ? (
            <p className="text-xs text-muted-foreground">
              Pořadí nebo supersérie se liší od plánu. Uloží se, až trénink začneš.
              <button type="button" className="ml-1 font-semibold text-primary underline-offset-2 hover:underline" onClick={() => setRows(initial)}>
                Vrátit podle plánu
              </button>
            </p>
          ) : null}

          <Button className="h-14 rounded-2xl text-[17px] font-bold" onClick={() => setStep(2)}>
            Dál: jak se cítím
            <ChevronRight aria-hidden="true" />
          </Button>
        </>
      ) : (
        <>
          <Button variant="ghost" className="-ml-2 h-11 w-fit rounded-full px-3 text-muted-foreground" onClick={() => setStep(1)}>
            Zpět na plán
          </Button>
          <CheckInForm plannedId={plannedId} layout={layout} />
        </>
      )}
    </div>
  );
}
