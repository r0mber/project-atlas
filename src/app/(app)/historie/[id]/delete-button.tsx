"use client";

import { useActionState, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteSession, type DeleteState } from "./actions";

/** Two-step delete: first tap asks, second tap deletes. */
export function DeleteWorkout({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteSession, {});

  if (!asking) {
    return (
      <Button
        type="button"
        variant="ghost"
        onClick={() => setAsking(true)}
        className="h-12 w-full rounded-2xl text-[15px] font-semibold text-destructive hover:text-destructive"
      >
        <Trash2 aria-hidden="true" />
        Smazat trénink
      </Button>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border border-destructive/40 bg-card p-4">
      <input type="hidden" name="id" value={id} />
      <p className="text-sm leading-relaxed">
        Opravdu smazat? Zmizí i všechny série, z grafů progresu i z kalendáře. Vrátit to nepůjde.
      </p>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={pending}
          onClick={() => setAsking(false)}
          className="h-12 rounded-xl text-[15px] font-semibold"
        >
          Zpět
        </Button>
        <Button type="submit" variant="destructive" disabled={pending} className="h-12 rounded-xl text-[15px] font-semibold">
          <Trash2 aria-hidden="true" />
          {pending ? "Mažu…" : "Smazat"}
        </Button>
      </div>
    </form>
  );
}
