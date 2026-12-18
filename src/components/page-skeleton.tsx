import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Instant placeholder while a screen loads its data (used by loading.tsx files).
 * The title is real, so a tap on the tab bar shows the new screen right away.
 */
export function PageSkeleton({ title, eyebrow, blocks = ["h-40", "h-24", "h-24"] }: {
  title?: string;
  eyebrow?: string;
  /** Height classes of the placeholder cards, top to bottom. */
  blocks?: string[];
}) {
  return (
    <div aria-busy="true" aria-live="polite">
      {title ? (
        <PageHeader eyebrow={eyebrow} title={title} />
      ) : (
        <Skeleton className="mb-6 h-9 w-40 rounded-xl" />
      )}
      <span className="sr-only">Načítám…</span>
      <div className="flex flex-col gap-4">
        {blocks.map((h, i) => (
          <Skeleton key={i} className={`${h} w-full rounded-3xl`} />
        ))}
      </div>
    </div>
  );
}
