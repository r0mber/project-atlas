"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateSessionTimes } from "./actions";

/** Local date "YYYY-MM-DD" and time "HH:MM" of an ISO timestamp, in the phone's time zone. */
function local(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

/**
 * Start and end of a finished workout, set automatically, fixable by hand.
 * An end earlier than the start means the workout went past midnight.
 */
export function EditTimes({ id, startedAt, finishedAt }: { id: string; startedAt: string; finishedAt: string }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function openForm() {
    const s = local(startedAt);
    setDate(s.date);
    setStart(s.time);
    setEnd(local(finishedAt).time);
    setError(null);
    setOpen(true);
  }

  function save() {
    setError(null);
    const from = new Date(`${date}T${start}`);
    const to = new Date(`${date}T${end}`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return setError("Vyplň datum, začátek a konec.");
    if (to <= from) to.setDate(to.getDate() + 1);
    startTransition(async () => {
      const result = await updateSessionTimes({ id, startedAt: from.toISOString(), finishedAt: to.toISOString() });
      if (!result.ok) return setError(result.error);
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <Button
        type="button"
        variant="ghost"
        onClick={openForm}
        className="h-11 self-start rounded-xl px-3 text-sm text-muted-foreground"
      >
        <Pencil aria-hidden="true" />
        Upravit čas
      </Button>
    );
  }

  return (
    <div className="mt-2 flex w-full flex-col gap-3 rounded-2xl bg-card p-4">
      <div className="grid grid-cols-2 gap-2">
        <label className="col-span-2 flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Datum</span>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-12 rounded-xl" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Začátek</span>
          <Input type="time" value={start} onChange={(e) => setStart(e.target.value)} className="h-12 rounded-xl" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Konec</span>
          <Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="h-12 rounded-xl" />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        Délka tréninku i počet dní od minulého se přepočítají a změnu uvidí i trenér v protokolu.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" className="h-12 rounded-xl" onClick={() => setOpen(false)} disabled={pending}>
          Zrušit
        </Button>
        <Button type="button" className="h-12 rounded-xl font-semibold" onClick={save} disabled={pending}>
          Uložit
        </Button>
      </div>
    </div>
  );
}
