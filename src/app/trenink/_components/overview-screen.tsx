"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, GripVertical, Play, Plus, Unlink2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { isFinished, joinWithNext, linkedWithNext, setsOf, splitAfter, type GroupChanges } from "@/lib/workout/logic";
import type { SessionExercise, SessionSet } from "@/lib/workout/types";
import { fmtClock, fmtNum } from "./format";
import { useNow } from "./rest-timer";
import { displayName, exerciseProgress } from "./sheets";

/** How long to hold a dragged exercise over another one to join them into a superset. */
const LINK_HOLD_MS = 600;

/**
 * The whole workout on one full screen: time, sets and volume so far, and every exercise
 * with its sets (done / planned) and what was done last time.
 * Tap an exercise to go to it. Drag the handle to change the order; hold it over another
 * exercise for a moment and release to join them into a superset. The small chain button
 * between two joined exercises splits them again.
 */
export function OverviewScreen({
  title,
  startedAt,
  exercises,
  sets,
  currentId,
  lastOf,
  onSelect,
  onReorder,
  onGroups,
  onAdd,
  onClose,
}: {
  title: string;
  startedAt: string;
  exercises: SessionExercise[];
  sets: SessionSet[];
  currentId: string;
  /** "140 kg × 5, 5, 4" from the last workout, if any. */
  lastOf: (ex: SessionExercise) => string | null;
  onSelect: (id: string) => void;
  onReorder: (next: SessionExercise[]) => void;
  onGroups: (changes: GroupChanges) => void;
  onAdd: () => void;
  onClose: () => void;
}) {
  // Local copy while dragging; saved once on drop.
  const [items, setItems] = useState(exercises);
  const [drag, setDrag] = useState<{ id: string; startY: number; offset: number } | null>(null);
  // Exercise the dragged one hovers over; `armed` once it was held there long enough.
  const [link, setLink] = useState<{ id: string; armed: boolean } | null>(null);
  const linkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());
  const now = useNow(true);

  // The parent passes a new onClose on every render; keep the latest in a ref so this runs once.
  // (Re-running it on every render would also cancel the superset hold timer below.)
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      if (linkTimer.current) clearTimeout(linkTimer.current);
    };
  }, []);

  // Groups change outside the drag: keep the local order, take the new groups.
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const list = items.map((e) => byId.get(e.id) ?? e).filter((e) => byId.has(e.id));
  for (const e of exercises) if (!list.some((x) => x.id === e.id)) list.push(e);

  const done = sets.filter((s) => !s.skipped);
  const plannedSets = exercises.reduce(
    (n, ex) => n + (ex.plan.type === "strength" && !ex.skipped ? ex.plan.sets.length : 0),
    0,
  );
  const extraSets = done.filter((s) => s.plannedIndex === null).length;
  const volume = done.reduce((v, s) => v + (s.weightKg ?? 0) * (s.reps ?? 0), 0);
  const finishedCount = exercises.filter((e) => isFinished(e, sets)).length;
  const current = byId.get(currentId);

  function hover(id: string | null) {
    if ((link?.id ?? null) === id) return;
    if (linkTimer.current) clearTimeout(linkTimer.current);
    linkTimer.current = null;
    if (!id) return setLink(null);
    setLink({ id, armed: false });
    linkTimer.current = setTimeout(() => {
      navigator.vibrate?.(30);
      setLink({ id, armed: true });
    }, LINK_HOLD_MS);
  }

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
    let over: string | null = null;
    const neighbour = (i: number) => rows.current.get(list[i]?.id ?? "")?.getBoundingClientRect();

    // The outer quarter of a neighbour swaps with it (startY moves by that row so the item stays
    // under the finger); its middle half is where you hold to join it into a superset.
    const below = neighbour(index + 1);
    const above = neighbour(index - 1);
    if (below && e.clientY > below.top + below.height * 0.75) {
      next = swap(list, index, index + 1);
      startY += below.height + ROW_GAP;
    } else if (above && e.clientY < above.top + above.height * 0.25) {
      next = swap(list, index, index - 1);
      startY -= above.height + ROW_GAP;
    } else if (below && e.clientY > below.top + below.height * 0.25) {
      over = list[index + 1].id;
    } else if (above && e.clientY < above.bottom - above.height * 0.25) {
      over = list[index - 1].id;
    }
    if (next !== list) setItems(next);
    hover(over);
    setDrag({ id: drag.id, startY, offset: e.clientY - startY });
  }

  function onPointerUp() {
    if (!drag) return;
    const armed = link?.armed ? link.id : null;
    hover(null);
    setDrag(null);

    if (armed) {
      // Joined exercises go next to each other: the dragged one right below its target.
      let ordered = list;
      const target = ordered.findIndex((x) => x.id === armed);
      const from = ordered.findIndex((x) => x.id === drag.id);
      if (Math.abs(target - from) !== 1) {
        const moved = ordered[from];
        ordered = ordered.filter((x) => x.id !== drag.id);
        ordered.splice(ordered.findIndex((x) => x.id === armed) + 1, 0, moved);
        setItems(ordered);
      }
      if (ordered.some((x, i) => x.id !== exercises[i]?.id)) onReorder(ordered);
      const a = ordered.findIndex((x) => x.id === armed);
      const b = ordered.findIndex((x) => x.id === drag.id);
      onGroups(joinWithNext(ordered, Math.min(a, b)));
      navigator.vibrate?.([20, 40, 20]);
      return;
    }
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

  function unlink(index: number) {
    navigator.vibrate?.(10);
    onGroups(splitAfter(list, index));
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background" role="dialog" aria-modal="true" aria-label="Přehled tréninku">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-[calc(12px+env(safe-area-inset-top))] pb-32">
          <header className="flex items-center gap-2">
            <Button variant="secondary" size="icon" className="size-11 shrink-0 rounded-2xl" onClick={onClose} aria-label="Zpět ke cviku">
              <ChevronLeft aria-hidden="true" />
            </Button>
            <div className="flex min-w-0 flex-col">
              <span className="text-xs text-muted-foreground">Přehled tréninku</span>
              <h2 className="truncate font-heading text-xl font-bold">{title}</h2>
            </div>
          </header>

          <section className="overflow-hidden rounded-[22px] bg-card" aria-label="Souhrn">
            <div className="h-1 bg-brand-gradient" aria-hidden="true" />
            <dl className="grid grid-cols-3 gap-2 px-3 py-4 text-center">
              <div className="flex flex-col-reverse gap-0.5">
                <dt className="text-xs text-muted-foreground">čas</dt>
                <dd className="font-heading text-2xl font-bold tabular-nums" suppressHydrationWarning>
                  {fmtClock((now - Date.parse(startedAt)) / 1000)}
                </dd>
              </div>
              <div className="flex flex-col-reverse gap-0.5">
                <dt className="text-xs text-muted-foreground">sérií</dt>
                <dd className="font-heading text-2xl font-bold tabular-nums">
                  {done.filter((s) => s.durationS !== null || s.reps !== null).length}
                  <span className="text-base text-muted-foreground">/{plannedSets + extraSets}</span>
                </dd>
              </div>
              <div className="flex flex-col-reverse gap-0.5">
                <dt className="text-xs text-muted-foreground">objem</dt>
                <dd className="font-heading text-2xl font-bold tabular-nums">
                  {volume >= 1000 ? `${fmtNum(Math.round(volume / 100) / 10)} t` : `${Math.round(volume)} kg`}
                </dd>
              </div>
            </dl>
          </section>

          <p className="text-sm text-muted-foreground">
            Hotovo {finishedCount} z {exercises.length} cviků. Klepni na cvik a přejdeš na něj. Za úchyt ho přesuneš;
            když ho podržíš nad jiným cvikem a pustíš, spojí se do supersérie.
          </p>

          <ol className="flex flex-col" style={{ gap: ROW_GAP }}>
            {list.map((ex, i) => {
              const finished = isFinished(ex, sets);
              const isCurrent = ex.id === currentId;
              const dragging = drag?.id === ex.id;
              const target = link?.id === ex.id ? link : null;
              const linkedUp = i > 0 && linkedWithNext(list, i - 1);
              const linkedDown = linkedWithNext(list, i);
              const last = lastOf(ex);
              return (
                <li
                  key={ex.id}
                  ref={(el) => {
                    if (el) rows.current.set(ex.id, el);
                    else rows.current.delete(ex.id);
                  }}
                  style={dragging ? { transform: `translateY(${drag.offset}px)` } : undefined}
                  className={cn("relative flex flex-col", dragging && "z-30")}
                >
                  <div
                    className={cn(
                      "flex items-center gap-1 rounded-[18px] border bg-card py-1.5 pr-1 pl-1 transition-colors",
                      isCurrent ? "border-primary bg-primary/10" : "border-border",
                      ex.group && "border-l-4 border-l-info",
                      target && (target.armed ? "border-info bg-info/15 ring-2 ring-info" : "ring-1 ring-info/50"),
                      dragging && "scale-[1.02] shadow-2xl shadow-black/60",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onSelect(ex.id)}
                      className="flex min-h-14 min-w-0 flex-1 items-start gap-3 rounded-xl px-2 py-1.5 text-left"
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full font-heading text-sm font-bold",
                          finished
                            ? "bg-success/15 text-success"
                            : isCurrent
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        {finished ? <Check className="size-4" aria-label="hotovo" /> : i + 1}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <span className="flex items-baseline justify-between gap-2">
                          <span
                            className={cn(
                              "truncate font-semibold",
                              ex.plan.type === "cardio" && "text-info",
                              finished && !isCurrent && "text-muted-foreground",
                            )}
                          >
                            {displayName(ex)}
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {target?.armed ? (
                              <span className="font-semibold text-info">pusť = supersérie</span>
                            ) : (
                              [isCurrent ? "teď" : null, ex.group ? `supersérie ${ex.group}` : null, ex.added ? "přidaný" : null]
                                .filter(Boolean)
                                .join(" · ") || exerciseProgress(ex, sets)
                            )}
                          </span>
                        </span>
                        <SetsLine exercise={ex} sets={sets} />
                        {last ? <span className="text-xs text-muted-foreground">minule {last}</span> : null}
                      </span>
                    </button>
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
                  </div>
                  {linkedDown && !drag ? (
                    <button
                      type="button"
                      onClick={() => unlink(i)}
                      aria-label={`Rozpojit supersérii: ${displayName(ex)} a ${displayName(list[i + 1])}`}
                      className="absolute bottom-0 left-1/2 z-20 flex size-11 -translate-x-1/2 translate-y-[calc(50%+4px)] items-center justify-center"
                    >
                      <span className="flex size-7 items-center justify-center rounded-full bg-background text-info ring-1 ring-info/60">
                        <Unlink2 className="size-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  ) : null}
                  {linkedUp ? <span className="sr-only">v supersérii s předchozím cvikem</span> : null}
                </li>
              );
            })}
          </ol>

          <Button variant="secondary" className="h-12 rounded-2xl" onClick={onAdd}>
            <Plus aria-hidden="true" />
            Přidat cvik
          </Button>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-background from-60% to-transparent px-4 pt-6 pb-[calc(16px+env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto mx-auto max-w-xl">
          <Button className="h-14 w-full rounded-2xl text-[17px] font-bold" onClick={() => onSelect(currentId)}>
            <Play aria-hidden="true" className="fill-current" />
            <span className="truncate">Pokračovat{current ? `: ${displayName(current)}` : ""}</span>
          </Button>
        </div>
      </div>
    </div>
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
