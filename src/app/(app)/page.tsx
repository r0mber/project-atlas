import Link from "next/link";
import { connection } from "next/server";
import { Download, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { getQueue, type QueuedWorkout } from "@/lib/data/planned-workouts";
import { countLabel, summarizeExercise } from "@/lib/format-plan";
import { cn } from "@/lib/utils";
import { removeFromQueue } from "./import/actions";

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
  const queue = await getQueue();
  const [next, ...rest] = queue.ok ? queue.items : [];

  return (
    <>
      <PageHeader
        eyebrow={todayLabel()}
        title="Atlas"
        action={
          <Button asChild variant="secondary" className="h-11 rounded-full px-4 font-semibold">
            <Link href="/import">
              <Download aria-hidden="true" />
              Import
            </Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-5">
        {!queue.ok ? (
          <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
            {queue.error}
          </p>
        ) : null}

        {next ? <NextWorkout item={next} /> : <EmptyNext />}

        <section className="flex flex-col gap-2.5">
          <h2 className="text-[13px] font-semibold text-muted-foreground">Ve frontě</h2>
          {rest.length ? (
            <ul className="flex flex-col gap-2">
              {rest.map((item) => (
                <li key={item.id} className="flex items-center gap-2 rounded-2xl bg-card py-1.5 pr-1.5 pl-4">
                  <div className="flex min-w-0 flex-1 flex-col py-1.5">
                    <span className="truncate font-semibold">{item.title}</span>
                    <span className="text-xs text-muted-foreground">{countLabel(item.workout)}</span>
                  </div>
                  <RemoveButton id={item.id} title={item.title} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-card px-4 py-3.5 text-sm text-muted-foreground">
              {next ? "Další tréninky ve frontě nejsou." : "Fronta je prázdná."}
            </p>
          )}
        </section>

        <section className="grid grid-cols-2 gap-2.5">
          <Stat label="Poslední trénink" value="–" />
          <Stat label="Tento měsíc" value="0 tréninků" />
        </section>
      </div>
    </>
  );
}

function NextWorkout({ item }: { item: QueuedWorkout }) {
  const { workout } = item;
  return (
    <section className="flex flex-col gap-3.5 rounded-[20px] border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-widest text-primary">Další trénink</span>
          <h2 className="font-heading text-[30px] leading-tight font-bold">{workout.title}</h2>
          <span className="text-sm text-muted-foreground">
            {[workout.focus, countLabel(workout)].filter(Boolean).join(" · ")}
          </span>
        </div>
        <RemoveButton id={item.id} title={workout.title} />
      </div>

      {workout.coach_notes ? (
        <p className="rounded-xl bg-background px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
          {workout.coach_notes}
        </p>
      ) : null}

      <ol className="flex flex-col divide-y divide-border">
        {workout.exercises.map((ex, i) => (
          <li key={i} className="flex items-baseline justify-between gap-3 py-2.5">
            <span className={cn("font-medium", ex.type === "cardio" && "text-info")}>{ex.name}</span>
            <span className="shrink-0 text-right text-sm text-muted-foreground">{summarizeExercise(ex)}</span>
          </li>
        ))}
      </ol>

      <Button disabled className="h-14 rounded-2xl text-[17px] font-bold">
        <Play aria-hidden="true" className="fill-current" />
        Začít trénink
      </Button>
      <p className="-mt-1.5 text-center text-xs text-muted-foreground">Režim tréninku přidáme v další funkci.</p>
    </section>
  );
}

function EmptyNext() {
  return (
    <section className="flex flex-col gap-3.5 rounded-[20px] border border-border bg-card p-5">
      <span className="text-xs font-semibold uppercase tracking-widest text-primary">Další trénink</span>
      <h2 className="font-heading text-[30px] leading-tight font-bold">Zatím žádný plán</h2>
      <p className="rounded-xl bg-background px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
        Nahraj trénink od trenéra přes Import. Na vyzkoušení je tam tlačítko „Vložit ukázku“.
      </p>
      <Button asChild className="h-14 rounded-2xl text-[17px] font-bold">
        <Link href="/import">
          <Download aria-hidden="true" />
          Importovat trénink
        </Link>
      </Button>
    </section>
  );
}

function RemoveButton({ id, title }: { id: string; title: string }) {
  return (
    <form action={removeFromQueue}>
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        className="size-11 rounded-full text-muted-foreground"
        aria-label={`Vyřadit z fronty: ${title}`}
      >
        <X aria-hidden="true" />
      </Button>
    </form>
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
