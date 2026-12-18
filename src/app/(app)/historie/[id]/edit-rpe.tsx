"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gauge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SessionRpePicker } from "@/components/session-rpe-picker";
import { updateSessionRpe } from "./actions";

/** Adds or changes the RPE of the whole workout after it was finished. */
export function EditRpe({ id, sessionRpe }: { id: string; sessionRpe: number | null }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<number | null>(sessionRpe);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await updateSessionRpe({ id, sessionRpe: value });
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
        onClick={() => {
          setValue(sessionRpe);
          setError(null);
          setOpen(true);
        }}
        className="h-11 self-start rounded-xl px-3 text-sm text-muted-foreground"
      >
        <Gauge aria-hidden="true" />
        {sessionRpe === null ? "Doplnit RPE" : "Upravit RPE"}
      </Button>
    );
  }

  return (
    <div className="mt-2 flex w-full flex-col gap-3 rounded-2xl bg-card p-4">
      <SessionRpePicker value={value} onChange={setValue} />
      <p className="text-xs text-muted-foreground">
        Zátěž tréninku = RPE × délka v minutách. Změnu uvidí i trenér v protokolu.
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
