import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { getCatalog } from "@/lib/data/exercises";
import { CatalogManager } from "./catalog-manager";

export const metadata: Metadata = { title: "Číselník cviků" };

/** The exercise catalog: browse, add, edit, archive, and export it for the trainer. */
export default async function CatalogPage() {
  const catalog = await getCatalog();
  return (
    <>
      <Link
        href="/nastaveni"
        className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-muted-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Nastavení
      </Link>
      <PageHeader title="Číselník cviků" />
      {catalog.ok ? (
        <CatalogManager initial={catalog.value} />
      ) : (
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {catalog.error}
        </p>
      )}
    </>
  );
}
