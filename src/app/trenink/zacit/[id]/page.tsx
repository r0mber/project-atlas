import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getQueue } from "@/lib/data/planned-workouts";
import { getActiveSession } from "@/lib/data/workout-sessions";
import { countLabel } from "@/lib/format-plan";
import { CheckInForm } from "./checkin-form";

export const metadata: Metadata = { title: "Začít trénink" };

export default async function StartWorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const active = await getActiveSession();
  if (active.ok && active.value) redirect("/trenink");

  const queue = await getQueue();
  const item = queue.ok ? queue.items.find((i) => i.id === id) : undefined;
  if (!item) redirect("/");

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/"
        className="-ml-2 flex h-11 w-fit items-center gap-1 rounded-full pr-3 pl-1 text-sm text-muted-foreground"
      >
        <ChevronLeft className="size-5" aria-hidden="true" />
        Domů
      </Link>

      <header className="flex flex-col gap-1">
        <span className="text-xs font-semibold uppercase tracking-widest text-primary">Než začneš</span>
        <h1 className="font-heading text-[30px] leading-tight font-bold">{item.title}</h1>
        <span className="text-sm text-muted-foreground">
          {[item.workout.focus, countLabel(item.workout)].filter(Boolean).join(" · ")}
        </span>
      </header>

      {!active.ok ? (
        <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {active.error}
        </p>
      ) : null}

      {item.workout.warmup ? (
        <section className="rounded-2xl bg-card px-4 py-3.5">
          <h2 className="text-[13px] font-semibold text-muted-foreground">Rozcvičení</h2>
          <p className="mt-1 text-sm leading-relaxed">{item.workout.warmup}</p>
        </section>
      ) : null}

      <CheckInForm plannedId={item.id} />
    </div>
  );
}
