import type { Metadata } from "next";
import { ComingSoon, PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Progres" };

export default function ProgressPage() {
  return (
    <>
      <PageHeader title="Progres" />
      <ComingSoon title="Progres u cviků" text="Tady bude vývoj vah a opakování u jednotlivých cviků." />
    </>
  );
}
