import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getQueue } from "@/lib/data/planned-workouts";
import { getCatalog } from "@/lib/data/exercises";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Import tréninku" };

export default async function ImportPage() {
  const [queue, catalog] = await Promise.all([getQueue(), getCatalog()]);
  const queued = queue.ok ? queue.items.length : 0;

  return (
    <>
      <Link
        href="/"
        className="-ml-2 mb-2 inline-flex h-11 items-center gap-1.5 rounded-xl px-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Zpět
      </Link>
      <PageHeader eyebrow="Plán od trenéra" title="Import tréninku" />
      {!queue.ok ? (
        <p className="mb-4 rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {queue.error}
        </p>
      ) : null}
      {!catalog.ok ? (
        <p className="mb-4 rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {catalog.error}
        </p>
      ) : null}
      <ImportForm queuedCount={queued} catalog={catalog.ok ? catalog.value : null} />
    </>
  );
}
