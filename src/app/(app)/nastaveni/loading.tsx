import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton title="Nastavení" blocks={["h-24", "h-24", "h-24"]} />;
}
