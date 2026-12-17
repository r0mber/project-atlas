import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Glyph paths of the Atlas mark ("Činka A"): letter A whose crossbar is a barbell. viewBox 0 0 100 100. */
export const ATLAS_MARK_PATHS = {
  legs: "M24 86 L50 16 L76 86",
  bar: "M4 60 L96 60",
  // Plates: the big one sits next to the A leg, the smaller one further out (as on a real barbell).
  plates: [
    { x: 15, y: 45, width: 8, height: 30, rx: 2 },
    { x: 9, y: 50, width: 5, height: 20, rx: 1.5 },
    { x: 77, y: 45, width: 8, height: 30, rx: 2 },
    { x: 86, y: 50, width: 5, height: 20, rx: 1.5 },
  ],
} as const;

/**
 * Atlas logo mark. Gradient strokes by default; `mono` uses currentColor (e.g. muted empty states).
 * Each instance needs its own gradient id: with a shared id, url(#id) resolves to the first one in the
 * document, and if that copy sits in a hidden subtree (e.g. the desktop SideNav on mobile) the browser
 * paints nothing.
 */
export function AtlasMark({ className, mono = false, title }: { className?: string; mono?: boolean; title?: string }) {
  const gradientId = `atlas-mark-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const paint = mono ? "currentColor" : `url(#${gradientId})`;
  return (
    <svg
      viewBox="0 0 100 100"
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {mono ? null : (
        <defs>
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="8" y1="92" x2="92" y2="8">
            <stop offset="0" stopColor="#4F8FEA" />
            <stop offset="0.5" stopColor="#A78BFA" />
            <stop offset="1" stopColor="#D65FD6" />
          </linearGradient>
        </defs>
      )}
      <path
        d={ATLAS_MARK_PATHS.legs}
        fill="none"
        stroke={paint}
        strokeWidth={11}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d={ATLAS_MARK_PATHS.bar} stroke={paint} strokeWidth={5} strokeLinecap="round" />
      {ATLAS_MARK_PATHS.plates.map((p) => (
        <rect key={`${p.x}`} {...p} fill={paint} />
      ))}
    </svg>
  );
}

/** Mark + gradient "Atlas" wordmark. */
export function AtlasWordmark({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <AtlasMark className={cn("size-[1.1em]", markClassName)} />
      <span className="font-heading font-bold tracking-tight text-brand-gradient">Atlas</span>
    </span>
  );
}

/** Quiet empty state with the Atlas mark. */
export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-3xl bg-card px-6 py-8 text-center">
      <AtlasMark className="mb-1 size-14 opacity-90" />
      <p className="font-heading text-lg font-semibold">{title}</p>
      <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}
