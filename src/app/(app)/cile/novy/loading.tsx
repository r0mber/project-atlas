import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton title="Nový cíl" blocks={["h-64", "h-24"]} />;
}
