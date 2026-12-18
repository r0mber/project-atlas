"use client";

import { LabelWithInfo, ScaleList } from "@/components/info-hint";
import { cn } from "@/lib/utils";

/** RPE of the whole workout, 1–10. Tapping the selected value again clears it. */
export function SessionRpePicker({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <LabelWithInfo
        label="Jak náročný byl celý trénink?"
        title="Jak hodnotit celý trénink?"
        className="text-sm font-semibold"
      >
        <p>
          Ohodnoť trénink jako celek, ne průměr sérií. Zadej ho zhruba 15–30 minut po tréninku a zeptej se sám sebe:
          „Jak těžké to celé bylo?“
        </p>
        <ScaleList
          rows={[
            ["1–2", "skoro nic, rozcvička"],
            ["3–4", "lehké, klidně bych šel znovu"],
            ["5–6", "pořádná práce, ale v pohodě"],
            ["7–8", "těžké, cítím se unavený"],
            ["9", "velmi těžké, skoro na doraz"],
            ["10", "maximum, víc to nešlo"],
          ]}
        />
        <p>
          Započítej všechno: těžké série, krátké pauzy, délku tréninku i to, jak ses cítil (spánek, stres). Těžký bench
          s jednou sérií na RPE 9,5 tak může skončit na 7, kdežto dlouhý objemový trénink se samými sériemi na RPE 8
          klidně na 8. Neřeš desetinky, stačí celé číslo a zadávej ho poctivě a pokaždé stejně.
        </p>
        <p>Z hodnocení a délky tréninku Atlas spočítá tréninkovou zátěž (RPE × minuty).</p>
      </LabelWithInfo>
      <p className="-mt-1 text-xs text-muted-foreground">
        Ohodnoť trénink jako celek, ne průměr sérií. Ideálně 15–30 min po konci, klidně později v historii.
      </p>
      <div className="grid grid-cols-5 gap-1.5" data-no-swipe>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(value === n ? null : n)}
            aria-pressed={value === n}
            className={cn(
              "h-11 rounded-xl text-sm font-semibold transition-colors",
              value === n ? "bg-brand-gradient text-primary-foreground" : "bg-secondary text-muted-foreground",
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
