"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CardioExercise } from "@/lib/schemas/plan";
import type { CardioResult } from "@/lib/workout/types";
import { fmtNum, parseNum } from "./format";

const asText = (n: number | null) => (n === null ? "" : fmtNum(n));

/** Cardio result: time, distance, heart rate. */
export function CardioForm({
  plan,
  result,
  onSave,
}: {
  plan: CardioExercise;
  result: CardioResult;
  onSave: (result: CardioResult) => void;
}) {
  const [duration, setDuration] = useState(asText(result.durationMin ?? plan.duration_min));
  const [distance, setDistance] = useState(asText(result.distanceKm));
  const [avgHr, setAvgHr] = useState(asText(result.avgHr));
  const [maxHr, setMaxHr] = useState(asText(result.maxHr));
  const [error, setError] = useState<string | null>(null);

  function save() {
    const values = {
      durationMin: parseNum(duration),
      distanceKm: parseNum(distance),
      avgHr: parseNum(avgHr),
      maxHr: parseNum(maxHr),
    };
    if (values.durationMin === null || Number.isNaN(values.durationMin) || values.durationMin < 0 || values.durationMin > 600) {
      return setError("Zadej čas v minutách.");
    }
    if (values.distanceKm !== null && (Number.isNaN(values.distanceKm) || values.distanceKm < 0 || values.distanceKm > 300)) {
      return setError("Vzdálenost musí být číslo v km.");
    }
    for (const hr of [values.avgHr, values.maxHr]) {
      if (hr !== null && (!Number.isInteger(hr) || hr < 30 || hr > 230)) {
        return setError("Tep zadej jako celé číslo 30–230.");
      }
    }
    setError(null);
    onSave({ ...values, doneAt: result.doneAt ?? new Date().toISOString() });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Čas (min)" value={duration} onChange={setDuration} placeholder={fmtNum(plan.duration_min)} />
        <Field
          label="Vzdálenost (km)"
          value={distance}
          onChange={setDistance}
          placeholder={plan.distance_km !== undefined ? fmtNum(plan.distance_km) : "nepovinné"}
        />
        <Field
          label="Průměrný tep"
          value={avgHr}
          onChange={setAvgHr}
          numeric
          placeholder={plan.target_hr ? `${plan.target_hr.min}–${plan.target_hr.max}` : "nepovinné"}
        />
        <Field label="Max. tep" value={maxHr} onChange={setMaxHr} numeric placeholder="nepovinné" />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button onClick={save} className="h-14 rounded-2xl text-[17px] font-bold">
        <Check aria-hidden="true" className="size-5" />
        {result.doneAt ? "Uložit změnu" : "Kardio hotové"}
      </Button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  numeric = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  numeric?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode={numeric ? "numeric" : "decimal"}
        placeholder={placeholder}
        className="h-14 rounded-2xl text-center font-heading text-2xl font-bold placeholder:font-sans placeholder:text-sm placeholder:font-normal md:text-2xl"
      />
    </label>
  );
}
