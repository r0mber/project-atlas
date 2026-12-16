"use client";

import { useActionState, useDeferredValue, useRef, useState } from "react";
import { CircleAlert, CircleCheck, FileUp, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { countLabel, summarizeExercise } from "@/lib/format-plan";
import { parsePlan } from "@/lib/schemas/plan";
import type { CatalogExercise } from "@/lib/exercises/catalog";
import { checkPlanAgainstCatalog } from "@/lib/exercises/plan-check";
import { samplePlan } from "@/lib/exercises/sample-plan";
import type { NewExercise } from "@/lib/schemas/plan";
import { cn } from "@/lib/utils";
import { importPlan, type ImportState } from "./actions";


export function ImportForm({ queuedCount, catalog }: { queuedCount: number; catalog: CatalogExercise[] | null }) {
  const [state, formAction, pending] = useActionState<ImportState, FormData>(importPlan, {});
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"append" | "replace">("append");
  const [loadError, setLoadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const deferredText = useDeferredValue(text);
  const parsed = deferredText.trim() ? parsePlan(deferredText) : null;
  // Same catalog check as on the server, so problems show before tapping import.
  const result = parsed?.ok && catalog ? checkPlanAgainstCatalog(parsed.plan, catalog) : parsed;
  const toAdd: NewExercise[] = result?.ok && "toAdd" in result ? (result.toAdd as NewExercise[]) : [];

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 500_000) {
      setLoadError("Soubor je moc velký (max 500 kB).");
      return;
    }
    setLoadError(null);
    setText(await file.text());
  }

  function loadSample() {
    if (!catalog) return setLoadError("Číselník cviků se nepodařilo načíst, ukázka nejde vytvořit.");
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(new Date());
    const plan = samplePlan(catalog, today);
    if (!plan) {
      return setLoadError(
        "Číselník cviků je prázdný, ukázka nemá z čeho vzniknout. Nejdřív ho naplň: Nastavení → Číselník cviků → Import od trenéra.",
      );
    }
    setLoadError(null);
    setText(JSON.stringify(plan, null, 2));
  }

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-2.5">
        <Button
          type="button"
          variant="secondary"
          className="h-12 rounded-2xl"
          onClick={() => fileInput.current?.click()}
        >
          <FileUp aria-hidden="true" />
          Vybrat soubor
        </Button>
        <Button type="button" variant="secondary" className="h-12 rounded-2xl" onClick={loadSample}>
          <Sparkles aria-hidden="true" />
          Vložit ukázku
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json,text/plain"
          className="hidden"
          onChange={onFile}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="plan" className="text-[13px] font-semibold text-muted-foreground">
          JSON od trenéra
        </label>
        <textarea
          id="plan"
          name="plan"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='Vlož sem odpověď trenéra, začíná {"schema": "atlas.plan/v1", …'
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="min-h-48 w-full rounded-2xl border border-input bg-card px-4 py-3 font-mono text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
        />
        {loadError ? <p className="text-sm text-destructive">{loadError}</p> : null}
      </div>

      {result && !result.ok ? <ErrorList errors={result.errors} /> : null}
      {state.errors?.length && !(result && !result.ok) ? <ErrorList errors={state.errors} /> : null}

      {result?.ok ? (
        <section className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-primary">
            <CircleCheck className="size-5" aria-hidden="true" />
            Plán je v pořádku: {result.plan.workouts.length}{" "}
            {result.plan.workouts.length === 1 ? "trénink" : result.plan.workouts.length < 5 ? "tréninky" : "tréninků"}
          </p>
          {toAdd.length ? (
            <div className="flex flex-col gap-1 rounded-xl bg-background px-3.5 py-3 text-sm">
              <span className="font-semibold">Trenér přidává do číselníku nové cviky:</span>
              <span className="text-muted-foreground">{toAdd.map((e) => e.name).join(", ")}</span>
            </div>
          ) : null}
          {result.plan.trainer_note ? (
            <p className="rounded-xl bg-background px-3.5 py-3 text-sm leading-relaxed text-muted-foreground">
              {result.plan.trainer_note}
            </p>
          ) : null}
          <ol className="flex flex-col gap-3">
            {result.plan.workouts.map((w, i) => (
              <li key={i} className="flex flex-col gap-1">
                <span className="font-heading text-lg font-bold">{w.title}</span>
                <span className="text-xs text-muted-foreground">{countLabel(w)}</span>
                <ul className="mt-1 flex flex-col gap-0.5 text-sm">
                  {w.exercises.map((ex, j) => (
                    <li key={j} className="flex justify-between gap-3">
                      <span className={cn(ex.type === "cardio" && "text-info")}>{ex.name}</span>
                      <span className="shrink-0 text-right text-muted-foreground">{summarizeExercise(ex)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {queuedCount > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[13px] font-semibold text-muted-foreground">
            Ve frontě už {queuedCount === 1 ? "je 1 trénink" : `jsou ${queuedCount} tréninky`}
          </legend>
          <ModeOption
            checked={mode === "append"}
            onChange={() => setMode("append")}
            title="Přidat na konec fronty"
            text="Stávající tréninky zůstanou."
          />
          <ModeOption
            checked={mode === "replace"}
            onChange={() => setMode("replace")}
            title="Nahradit frontu"
            text="Stávající tréninky se z fronty vyřadí."
          />
        </fieldset>
      ) : null}
      <input type="hidden" name="mode" value={mode} />

      <Button type="submit" disabled={!result?.ok || !catalog || pending} className="h-14 rounded-2xl text-[17px] font-bold">
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        {mode === "replace" && queuedCount > 0 ? "Nahradit frontu" : "Přidat do fronty"}
      </Button>
    </form>
  );
}

function ErrorList({ errors }: { errors: string[] }) {
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-2xl border border-destructive/40 bg-card px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-destructive">
        <CircleAlert className="size-5" aria-hidden="true" />
        Plán nejde nahrát
      </p>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
        {errors.map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ul>
    </div>
  );
}

function ModeOption(props: { checked: boolean; onChange: () => void; title: string; text: string }) {
  return (
    <label
      className={cn(
        "flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border bg-card px-4 py-3",
        props.checked ? "border-primary" : "border-border",
      )}
    >
      <input type="radio" name="mode-ui" checked={props.checked} onChange={props.onChange} className="size-5 accent-primary" />
      <span className="flex flex-col">
        <span className="text-sm font-semibold">{props.title}</span>
        <span className="text-xs text-muted-foreground">{props.text}</span>
      </span>
    </label>
  );
}
