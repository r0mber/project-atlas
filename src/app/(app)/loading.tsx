import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton blocks={["h-48", "h-28", "h-28", "h-20"]} />;
}
