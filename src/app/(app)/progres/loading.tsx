import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton title="Progres" blocks={["h-11", "h-16", "h-16", "h-16", "h-16"]} />;
}
