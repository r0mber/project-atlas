"use client";

import { LabelWithInfo, ScaleList } from "@/components/info-hint";
import { cn } from "@/lib/utils";

/** RPE of the whole workout, 1–10. Tapping the selected value again clears it. */
export function SessionRpePicker({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <LabelWithInfo
        label="RPE celého tréninku (1–10)"
        title="Co znamená RPE celého tréninku?"
        className="text-sm font-semibold"
      >
        <p>
          Jedno číslo za celý trénink: jak moc tě to dnes celkově dalo. Nejpřesnější je 10–30 minut po konci, až
          opadne adrenalin z poslední série. Klidně ho doplň později v historii.
        </p>
        <ScaleList
          rows={[
            ["1–2", "velmi lehké, skoro rozcvička"],
            ["3–4", "lehké, šlo to samo"],
            ["5–6", "střední, poctivá práce"],
            ["7–8", "těžké, musel jsem se snažit"],
            ["9", "velmi těžké, skoro na doraz"],
            ["10", "maximum, víc by nešlo"],
          ]}
        />
        <p>Z RPE a délky tréninku Atlas spočítá tréninkovou zátěž (RPE × minuty) pro trenéra.</p>
      </LabelWithInfo>
      <p className="-mt-1 text-xs text-muted-foreground">
        Jak těžký byl trénink jako celek? Ideálně zadej 10–30 min po konci.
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
