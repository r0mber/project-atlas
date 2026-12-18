"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { Check, ChevronDown, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { saveMeasurement, type MeasurementInput } from "../actions";

type OptKey = Exclude<keyof MeasurementInput, "day" | "kg">;

const WAIST = { key: "waistCm", label: "Obvod pasu", unit: "cm", placeholder: "86,5" } as const;

/** Body composition from the watch. */
const FIELDS: { key: OptKey; label: string; unit: string; placeholder: string; integer?: boolean }[] = [
  { key: "muscleKg", label: "Kosterní svaly", unit: "kg", placeholder: "36,2" },
  { key: "fatPct", label: "Tělesný tuk", unit: "%", placeholder: "18,5" },
  { key: "fatKg", label: "Tělesný tuk", unit: "kg", placeholder: "15,2" },
  { key: "waterKg", label: "Tělesná voda", unit: "kg", placeholder: "48,0" },
  { key: "bmi", label: "BMI", unit: "", placeholder: "24,8" },
  { key: "bmrKcal", label: "Bazální metabolismus", unit: "kcal", placeholder: "1780", integer: true },
];

const inputClass =
  "h-11 w-full rounded-xl border border-input bg-secondary px-3 text-base tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive";

const parseNum = (s: string) => Number(s.replace(",", ".").replace(/\s/g, "").trim());
const fmt = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

/** Morning measurement outside a workout: weight, waist and body composition from the watch, any of them on its own. */
export function MeasurementEntry({ lastKg, today }: { lastKg: number | null; today: string }) {
  const [day, setDay] = useState(today);
  const [kg, setKg] = useState("");
  const [opt, setOpt] = useState<Partial<Record<OptKey, string>>>({});
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const hintId = useId();

  function submit(e: FormEvent) {
    e.preventDefault();
    const weight = kg.trim() ? parseNum(kg) : null;
    if (weight !== null && !Number.isFinite(weight)) {
      setError("Váha: zadej číslo, třeba 82,4.");
      return;
    }
    const input: MeasurementInput = { day };
    if (weight !== null) input.kg = weight;
    for (const f of [WAIST, ...FIELDS]) {
      const raw = opt[f.key]?.trim();
      if (!raw) continue;
      const n = parseNum(raw);
      if (!Number.isFinite(n)) {
        setError(`${f.label}${f.unit ? ` (${f.unit})` : ""}: zadej číslo.`);
        return;
      }
      input[f.key] = n;
    }
    const withComposition = FIELDS.some((f) => input[f.key] !== undefined);
    if (weight === null && input.waistCm === undefined && !withComposition) {
      setError("Zadej váhu, třeba 82,4, nebo jinou hodnotu (pas, složení těla).");
      return;
    }
    const parts = [
      weight !== null ? `${fmt(weight)} kg` : null,
      input.waistCm !== undefined ? `pas ${fmt(input.waistCm)} cm` : null,
      withComposition ? "složení těla" : null,
    ].filter(Boolean);
    setError(null);
    start(async () => {
      const res = await saveMeasurement(input);
      if (res.ok) {
        setSaved(
          `Uloženo ${parts.slice(0, -1).join(", ")}${parts.length > 1 ? " a " : ""}${parts.at(-1)}` +
            (day === today ? "." : ` k ${Number(day.slice(8))}. ${Number(day.slice(5, 7))}.`),
        );
        setKg("");
        setOpt({});
        setDay(today);
      } else setError(res.error);
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-semibold">Ranní váha</span>
          <span className="relative">
            <input
              inputMode="decimal"
              autoComplete="off"
              placeholder={lastKg !== null ? String(lastKg).replace(".", ",") : "např. 82,4"}
              value={kg}
              onChange={(e) => {
                setKg(e.target.value);
                setSaved(null);
              }}
              className={cn(inputClass, "pr-10")}
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">kg</span>
          </span>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Datum</span>
          <input
            type="date"
            value={day}
            max={today}
            onChange={(e) => setDay(e.target.value || today)}
            className={cn(inputClass, "w-[9.5rem] px-2 [color-scheme:dark]")}
          />
        </label>
      </div>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-11 items-center justify-between gap-2 rounded-xl px-1 text-left text-sm font-semibold text-primary"
      >
        Obvod pasu a složení těla (volitelné)
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="col-span-2 flex min-w-0 flex-col gap-1">
            <span className="text-xs text-muted-foreground">Obvod pasu (cm)</span>
            <input
              inputMode="decimal"
              autoComplete="off"
              placeholder={WAIST.placeholder}
              value={opt.waistCm ?? ""}
              onChange={(e) => {
                setOpt((o) => ({ ...o, waistCm: e.target.value }));
                setSaved(null);
              }}
              aria-describedby={`${hintId}-waist`}
              className={inputClass}
            />
            <span id={`${hintId}-waist`} className="text-xs leading-relaxed text-muted-foreground">
              Ráno nalačno, ve výšce pupku, po výdechu, metr nestahovat.
            </span>
          </label>
          <span className="col-span-2 pt-2 text-xs font-semibold text-muted-foreground">Složení těla z hodinek</span>
          {FIELDS.map((f) => (
            <label key={f.key} className="flex min-w-0 flex-col gap-1">
              <span className="text-xs text-muted-foreground">
                {f.label}
                {f.unit ? ` (${f.unit})` : ""}
              </span>
              <input
                inputMode={f.integer ? "numeric" : "decimal"}
                autoComplete="off"
                placeholder={f.placeholder}
                value={opt[f.key] ?? ""}
                onChange={(e) => {
                  setOpt((o) => ({ ...o, [f.key]: e.target.value }));
                  setSaved(null);
                }}
                className={inputClass}
              />
            </label>
          ))}
          <p className="col-span-2 text-xs leading-relaxed text-muted-foreground">
            Hodnoty z hodinek jsou orientační, důležitý je trend. Měř ideálně ráno nalačno, po záchodě a vždy stejně.
            Prázdné pole nic nepřepíše.
          </p>
        </div>
      ) : null}

      <Button type="submit" disabled={pending} className="h-11 rounded-xl px-4">
        <Scale className="size-4" aria-hidden="true" />
        {pending ? "Ukládám…" : "Zapsat měření"}
      </Button>
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : saved !== null ? (
        <p className="flex items-center gap-1 text-xs text-success">
          <Check className="size-3.5" aria-hidden="true" />
          {saved}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Jedno měření za den, další zápis ho doplní nebo přepíše. Každá hodnota jde zapsat i samostatně. Váha z
          check-inu se do trendu počítá taky.
        </p>
      )}
    </form>
  );
}
