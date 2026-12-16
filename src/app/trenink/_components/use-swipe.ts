"use client";

import { useEffect, useRef } from "react";

type Direction = "left" | "right";

const MIN_DISTANCE = 60;
const MAX_DURATION_MS = 800;

/**
 * Horizontal swipe on touch screens. Spread the returned handlers on an element.
 * Mostly-vertical moves (scrolling) and gestures that start in a text field are ignored.
 */
export function useSwipe(onSwipe: (direction: Direction) => void) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  const callback = useRef(onSwipe);
  useEffect(() => {
    callback.current = onSwipe;
  });

  return {
    onTouchStart(e: React.TouchEvent) {
      const target = e.target as HTMLElement;
      if (e.touches.length !== 1 || target.closest("input, textarea, select, [data-no-swipe]")) {
        start.current = null;
        return;
      }
      const t = e.touches[0];
      start.current = { x: t.clientX, y: t.clientY, t: Date.now() };
    },
    onTouchEnd(e: React.TouchEvent) {
      const s = start.current;
      start.current = null;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * 2 || Date.now() - s.t > MAX_DURATION_MS) return;
      navigator.vibrate?.(10);
      callback.current(dx < 0 ? "left" : "right");
    },
  };
}
