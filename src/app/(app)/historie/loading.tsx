import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton title="Historie" blocks={["h-72", "h-24", "h-16", "h-16", "h-16"]} />;
}
