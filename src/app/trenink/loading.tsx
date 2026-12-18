import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton blocks={["h-14", "h-64", "h-24"]} />;
}
