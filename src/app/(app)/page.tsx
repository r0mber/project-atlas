import { connection } from "next/server";
import { Download, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";

function todayLabel() {
  const text = new Intl.DateTimeFormat("cs-CZ", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Prague",
  }).format(new Date());
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default async function HomePage() {
  // Render per request so the date is always today.
  await connection();
  return (
    <>
      <PageHeader
        eyebrow={todayLabel()}
        title="Atlas"
        action={
          <Button variant="secondary" disabled className="h-11 rounded-full px-4 font-semibold">
            <Download aria-hidden="true" />
            Import
          </Button>
        }
      />

      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-3.5 rounded-[20px] border border-border bg-card p-5">
          <span className="text-xs font-semibold uppercase tracking-widest text-primary">Další trénink</span>
          <h2 className="font-heading text-[30px] leading-tight font-bold">Zatím žádný plán</h2>
          <p className="rounded-xl bg-background px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
            Až přidáme import, nahraješ sem trénink od trenéra a objeví se tady.
          </p>
          <Button disabled className="h-14 rounded-2xl text-[17px] font-bold">
            <Play aria-hidden="true" className="fill-current" />
            Začít trénink
          </Button>
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="text-[13px] font-semibold text-muted-foreground">Ve frontě</h2>
          <p className="rounded-2xl bg-card px-4 py-3.5 text-sm text-muted-foreground">Fronta je prázdná.</p>
        </section>

        <section className="grid grid-cols-2 gap-2.5">
          <Stat label="Poslední trénink" value="–" />
          <Stat label="Tento měsíc" value="0 tréninků" />
        </section>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-card px-4 py-3.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-heading text-[22px] font-bold">{value}</span>
    </div>
  );
}
