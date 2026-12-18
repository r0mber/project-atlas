import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton eyebrow="Plán od trenéra" title="Import tréninku" blocks={["h-56"]} />;
}
