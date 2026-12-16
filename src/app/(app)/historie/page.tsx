import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Historie" };

export default function HistoryPage() {
  return (
    <>
      <PageHeader title="Historie" />
      <ComingSoon title="Historie tréninků" text="Tady uvidíš odjeté tréninky a jejich protokoly." />
    </>
  );
}
