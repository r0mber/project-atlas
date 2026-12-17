"use client";

import { useRef, useState } from "react";
import { Check, CircleDashed, GripVertical, Link2, Plus, Unlink2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { isFinished, joinWithNext, linkedWithNext, setsOf, splitAfter, type GroupChanges } from "@/lib/workout/logic";
import type { SessionExercise, SessionSet } from "@/lib/workout/types";
import { fmtNum } from "./format";
import { Sheet } from "./sheet";
import { displayName, exerciseProgress } from "./sheets";

/**
 * The whole workout on one screen: what is done and what is left, set by set.
 * Tap an exercise to go to it, drag the handle to change the order, add an exercise,
 * or join / split supersets.
 */
export function OverviewSheet({
  exercises,
  sets,
  currentId,
  onSelect,
  onReorder,
  onGroups,
  onAdd,
  onClose,
}: {
  exercises: SessionExercise[];
  sets: SessionSet[];
  currentId: string;
  onSelect: (id: string) => void;
  onReorder: (next: SessionExercise[]) => void;
  onGroups: (changes: GroupChanges) => void;
  onAdd: () => void;
  onClose: () => void;
}) {
  // Local copy while dragging; saved once on drop.
  const [items, setItems] = useState(exercises);
  const [drag, setDrag] = useState<{ id: string; startY: number; offset: number } | null>(null);
  const [editGroups, setEditGroups] = useState(false);
  const rows = useRef(new Map<string, HTMLLIElement>());

  // Groups change outside the drag: keep the local order, take the new groups.
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const list = items.map((e) => byId.get(e.id) ?? e).filter((e) => byId.has(e.id));
  for (const e of exercises) if (!list.some((x) => x.id === e.id)) list.push(e);

  const finishedCount = exercises.filter((e) => isFinished(e, sets)).length;
  const doneSets = sets.filter((s) => !s.skipped).length;

  function onPointerDown(e: React.PointerEvent, id: string) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    navigator.vibrate?.(15);
    setItems(list);
    setDrag({ id, startY: e.clientY, offset: 0 });
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drag) return;
    const index = list.findIndex((x) => x.id === drag.id);
    let startY = drag.startY;
    let next = list;
    const neighbour = (i: number) => rows.current.get(list[i]?.id ?? "")?.getBoundingClientRect();

    // Crossing the middle of a neighbour swaps with it; startY moves by that row so the item stays under the finger.
    const below = neighbour(index + 1);
    const above = neighbour(index - 1);
    if (below && e.clientY > below.top + below.height / 2) {
      next = swap(list, index, index + 1);
      startY += below.height + ROW_GAP;
    } else if (above && e.clientY < above.top + above.height / 2) {
      next = swap(list, index, index - 1);
      startY -= above.height + ROW_GAP;
    }
    if (next !== list) setItems(next);
    setDrag({ id: drag.id, startY, offset: e.clientY - startY });
  }

  function onPointerUp() {
    if (!drag) return;
    setDrag(null);
    if (list.some((x, i) => x.id !== exercises[i]?.id)) onReorder(list);
  }

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const by = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    const target = index + by;
    if (!by || target < 0 || target >= list.length) return;
    e.preventDefault();
    const next = swap(list, index, target);
    setItems(next);
    onReorder(next);
  }

  function toggleLink(index: number) {
    navigator.vibrate?.(10);
    onGroups(linkedWithNext(list, index) ? splitAfter(list, index) : joinWithNext(list, index));
  }

  return (
    <Sheet title="Přehled tréninku" onClose={onClose}>
      <p className="text-sm text-muted-foreground">
        Hotovo {finishedCount} z {exercises.length} cviků · {doneSets}{" "}
        {doneSets === 1 ? "série" : doneSets > 1 && doneSets < 5 ? "série" : "sérií"}.{" "}
        {editGroups
          ? "Řetízkem mezi cviky je spojíš do supersérie (budou se střídat), znovu klepnutím rozpojíš."
          : "Klepni na cvik, na který jdeš, nebo ho přetáhni za úchyt vpravo."}
      </p>
      <ol className="flex flex-col" style={{ gap: ROW_GAP }}>
        {list.map((ex, i) => {
          const finished = isFinished(ex, sets);
          const current = ex.id === currentId;
          const dragging = drag?.id === ex.id;
          const linkedUp = i > 0 && linkedWithNext(list, i - 1);
          const linkedDown = linkedWithNext(list, i);
          return (
            <li
              key={ex.id}
              ref={(el) => {
                if (el) rows.current.set(ex.id, el);
                else rows.current.delete(ex.id);
              }}
              style={dragging ? { transform: `translateY(${drag.offset}px)` } : undefined}
              className={cn("relative flex flex-col", dragging && "z-10")}
            >
              <div
                className={cn(
                  "flex items-center gap-1 rounded-2xl bg-secondary py-1 pr-1 pl-1",
                  ex.group && "border-l-4 border-primary",
                  current && "ring-2 ring-primary",
                  dragging && "scale-[1.02] shadow-2xl shadow-black/60",
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelect(ex.id)}
                  className="flex min-h-12 min-w-0 flex-1 items-start gap-3 rounded-xl px-2 py-1.5 text-left"
                >
                  {finished ? (
                    <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-label="hotovo" />
                  ) : (
                    <CircleDashed className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  )}
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className={cn("truncate font-semibold", ex.plan.type === "cardio" && "text-info")}>
                      {displayName(ex)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {[
                        current ? "teď" : null,
                        ex.group ? `supersérie ${ex.group}` : null,
                        ex.added ? "přidaný" : null,
                        exerciseProgress(ex, sets),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <SetsLine exercise={ex} sets={sets} />
                  </span>
                </button>
                {!editGroups ? (
                  <button
                    type="button"
                    onPointerDown={(e) => onPointerDown(e, ex.id)}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                    onKeyDown={(e) => onKeyDown(e, i)}
                    aria-label={`Přesunout: ${displayName(ex)} (šipky nahoru a dolů)`}
                    className={cn(
                      "flex size-12 shrink-0 touch-none items-center justify-center self-center rounded-xl text-muted-foreground select-none",
                      dragging ? "cursor-grabbing text-primary" : "cursor-grab",
                    )}
                  >
                    <GripVertical aria-hidden="true" className="size-5" />
                  </button>
                ) : null}
              </div>
              {editGroups && i < list.length - 1 ? (
                <button
                  type="button"
                  onClick={() => toggleLink(i)}
                  aria-pressed={linkedDown}
                  className={cn(
                    "mt-2 flex h-11 items-center justify-center gap-2 rounded-xl border border-dashed text-sm font-semibold",
                    linkedDown ? "border-primary text-primary" : "border-border text-muted-foreground",
                  )}
                >
                  {linkedDown ? (
                    <>
                      <Unlink2 className="size-4" aria-hidden="true" />
                      Rozpojit supersérii
                    </>
                  ) : (
                    <>
                      <Link2 className="size-4" aria-hidden="true" />
                      Spojit do supersérie
                    </>
                  )}
                </button>
              ) : !editGroups && linkedDown ? (
                <span aria-hidden="true" className="ml-5 h-2 w-1 bg-primary" style={{ marginBottom: -ROW_GAP }} />
              ) : null}
              {linkedUp ? <span className="sr-only">v supersérii s předchozím cvikem</span> : null}
            </li>
          );
        })}
      </ol>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" className="h-12 rounded-2xl" onClick={onAdd}>
          <Plus aria-hidden="true" />
          Přidat cvik
        </Button>
        <Button
          variant={editGroups ? "default" : "secondary"}
          className="h-12 rounded-2xl"
          onClick={() => setEditGroups((v) => !v)}
          disabled={list.length < 2}
        >
          <Link2 aria-hidden="true" />
          {editGroups ? "Hotovo" : "Supersérie"}
        </Button>
      </div>
    </Sheet>
  );
}

/** Planned sets in order: logged ones bright, skipped struck through, the rest as planned (dimmed). */
function SetsLine({ exercise, sets }: { exercise: SessionExercise; sets: SessionSet[] }) {
  if (exercise.plan.type !== "strength" || exercise.skipped) return null;
  const own = setsOf(sets, exercise.id);
  const byPlanned = new Map(own.filter((s) => s.plannedIndex !== null).map((s) => [s.plannedIndex!, s]));
  const extra = own.filter((s) => s.plannedIndex === null && !s.skipped);

  const chips = [
    ...exercise.plan.sets.map((planned, i) => {
      const logged = byPlanned.get(i);
      if (logged?.skipped) return { key: `p${i}`, text: "vynech.", state: "skipped" as const };
      if (logged) return { key: logged.id, text: short(logged.reps, logged.durationS, logged.weightKg), state: "done" as const };
      return {
        key: `p${i}`,
        text: short(planned.reps ?? null, planned.duration_s ?? null, planned.weight_kg ?? null),
        state: "planned" as const,
      };
    }),
    ...extra.map((s) => ({ key: s.id, text: `+${short(s.reps, s.durationS, s.weightKg)}`, state: "done" as const })),
  ];

  return (
    <span className="flex flex-wrap gap-1">
      {chips.map((c) => (
        <span
          key={c.key}
          className={cn(
            "rounded-md px-1.5 py-0.5 text-xs tabular-nums",
            c.state === "done" && "bg-card font-semibold text-foreground",
            c.state === "planned" && "border border-dashed border-border text-muted-foreground",
            c.state === "skipped" && "text-muted-foreground line-through",
          )}
        >
          {c.text}
        </span>
      ))}
    </span>
  );
}

/** "8×80", "30 s", "10×" (body weight). */
function short(reps: number | null, durationS: number | null, weightKg: number | null) {
  const amount = durationS !== null ? `${durationS} s` : `${reps ?? 0}×`;
  if (weightKg === null) return amount;
  return durationS !== null ? `${amount} ${fmtNum(weightKg)} kg` : `${amount}${fmtNum(weightKg)}`;
}

const ROW_GAP = 8;

function swap<T>(list: T[], a: number, b: number) {
  const next = [...list];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}
