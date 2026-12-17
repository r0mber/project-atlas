"use client";

import { useEffect, useRef, useState } from "react";
import { joinWithNext, splitAfter, type GroupChanges, type Grouped } from "@/lib/workout/logic";

/** How long to hold a dragged item over another one to join them into a superset. */
const LINK_HOLD_MS = 600;
/** Vertical gap between rows in px; the list must use the same gap. */
export const ROW_GAP = 8;

/**
 * Drag to reorder, hold over another item to join a superset.
 * The outer quarter of a neighbour swaps with it; holding over its middle half for
 * LINK_HOLD_MS arms a link, and releasing then joins the two (dragged right below the target).
 * Used by the workout overview and the plan before the workout.
 */
export function useDragList<T extends Grouped>({
  items: source,
  onReorder,
  onGroups,
}: {
  items: T[];
  onReorder: (next: T[]) => void;
  onGroups: (changes: GroupChanges) => void;
}) {
  // Local order while dragging; handed to onReorder once on drop.
  const [items, setItems] = useState(source);
  const [drag, setDrag] = useState<{ id: string; startY: number; offset: number } | null>(null);
  // Item the dragged one hovers over; `armed` once it was held there long enough.
  const [link, setLink] = useState<{ id: string; armed: boolean } | null>(null);
  const linkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rows = useRef(new Map<string, HTMLElement>());

  useEffect(
    () => () => {
      if (linkTimer.current) clearTimeout(linkTimer.current);
    },
    [],
  );

  // While dragging, the page must not scroll or bounce under the finger (on a scrollable page,
  // e.g. the plan before the workout, Android otherwise takes the held touch over and the
  // superset link never arms). The workout overview gets this from its sheet.
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const body = document.body.style.overflow;
    const html = document.documentElement.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overflow = body;
      document.documentElement.style.overscrollBehavior = html;
    };
  }, [dragging]);

  // While dragging, the local order (data refreshed from the source); otherwise the source as is.
  const byId = new Map(source.map((e) => [e.id, e]));
  let list = source;
  if (drag) {
    list = items.map((e) => byId.get(e.id) ?? e).filter((e) => byId.has(e.id));
    for (const e of source) if (!list.some((x) => x.id === e.id)) list.push(e);
  }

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
      let ordered = list;
      const target = ordered.findIndex((x) => x.id === armed);
      const from = ordered.findIndex((x) => x.id === drag.id);
      if (Math.abs(target - from) !== 1) {
        const moved = ordered[from];
        ordered = ordered.filter((x) => x.id !== drag.id);
        ordered.splice(ordered.findIndex((x) => x.id === armed) + 1, 0, moved);
        setItems(ordered);
      }
      if (ordered.some((x, i) => x.id !== source[i]?.id)) onReorder(ordered);
      const a = ordered.findIndex((x) => x.id === armed);
      const b = ordered.findIndex((x) => x.id === drag.id);
      onGroups(joinWithNext(ordered, Math.min(a, b)));
      navigator.vibrate?.([20, 40, 20]);
      return;
    }
    if (list.some((x, i) => x.id !== source[i]?.id)) onReorder(list);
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

  return {
    list,
    drag,
    link,
    unlink,
    rowRef: (id: string) => (el: HTMLElement | null) => {
      if (el) rows.current.set(id, el);
      else rows.current.delete(id);
    },
    rowStyle: (id: string) => (drag?.id === id ? { transform: `translateY(${drag.offset}px)` } : undefined),
    handleProps: (id: string, index: number) => ({
      onPointerDown: (e: React.PointerEvent) => onPointerDown(e, id),
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      // A long press must not open the context menu (it would cancel the drag before the link arms).
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      onKeyDown: (e: React.KeyboardEvent) => onKeyDown(e, index),
    }),
  };
}

function swap<T>(list: T[], a: number, b: number) {
  const next = [...list];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}
