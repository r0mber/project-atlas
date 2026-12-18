"use client";

import { useMemo, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  ChevronRight,
  Dumbbell,
  Gauge,
  Repeat,
  Ruler,
  Scale,
  Search,
  Target,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EQUIPMENT, MUSCLE_GROUPS, searchCatalog, type CatalogExercise, type MuscleGroup } from "@/lib/exercises/catalog";
import {
  GOAL_TYPE_HINT,
  GOAL_TYPE_LABEL,
  GOAL_TYPES,
  isExerciseGoal,
  suggestTitle,
  type Goal,
  type GoalSpec,
  type GoalType,
} from "@/lib/goals/schema";
import { progressHref } from "@/lib/progress/stats";
import { cn } from "@/lib/utils";
import { saveGoal } from "../actions";

const ICONS: Record<GoalType, LucideIcon> = {
  e1rm: Gauge,
  sets_reps_weight: Dumbbell,
  reps: Repeat,
  body_weight: Scale,
  waist_cm: Ruler,
  workouts_count: CalendarCheck,
  manual: Target,
};

type Fields = {
  kg: string;
  sets: string;
  reps: string;
  rpeMax: string;
  direction: "up" | "down";
  maxCm: string;
  count: string;
  since: string;
};

const str = (v: number | undefined) => (v === undefined ? "" : String(v).replace(".", ","));
const parseNum = (s: string) => {
  const t = s.replace(",", ".").replace(/\s/g, "").trim();
  return t === "" ? undefined : Number(t);
};

function initialFields(goal: Goal | null, today: string): Fields {
  const f: Fields = { kg: "", sets: "5", reps: "5", rpeMax: "", direction: "up", maxCm: "", count: "", since: today };
  if (!goal) return f;
  switch (goal.type) {
    case "e1rm":
      return { ...f, kg: str(goal.target.kg) };
    case "sets_reps_weight":
      return {
        ...f,
        kg: str(goal.target.kg),
        sets: str(goal.target.sets),
        reps: str(goal.target.reps),
        rpeMax: str(goal.target.rpe_max),
      };
    case "reps":
      return { ...f, reps: str(goal.target.reps), kg: str(goal.target.kg) };
    case "body_weight":
      return { ...f, kg: str(goal.target.kg), direction: goal.target.direction };
    case "waist_cm":
      return { ...f, maxCm: str(goal.target.max_cm) };
    case "workouts_count":
      return { ...f, count: str(goal.target.count), since: goal.target.since };
    case "manual":
      return f;
  }
}

/** The target object for the chosen type; numbers left as typed (the server validates). */
function buildTarget(type: GoalType, f: Fields): Record<string, unknown> {
  switch (type) {
    case "e1rm":
      return { kg: parseNum(f.kg) };
    case "sets_reps_weight": {
      const rpe = parseNum(f.rpeMax);
      return { sets: parseNum(f.sets), reps: parseNum(f.reps), kg: parseNum(f.kg) ?? 0, ...(rpe !== undefined ? { rpe_max: rpe } : {}) };
    }
    case "reps": {
      const kg = parseNum(f.kg);
      return { reps: parseNum(f.reps), ...(kg ? { kg } : {}) };
    }
    case "body_weight":
      return { kg: parseNum(f.kg), direction: f.direction };
    case "waist_cm":
      return { max_cm: parseNum(f.maxCm) };
    case "workouts_count":
      return { count: parseNum(f.count), since: f.since };
    case "manual":
      return {};
  }
}

const inputClass = "h-12 rounded-xl text-base tabular-nums";

/**
 * New goal in three steps: type → exercise from the catalog (for exercise goals) → target, deadline, title.
 * Editing opens right at the last step; the type stays.
 */
export function GoalForm({
  exercises,
  goal,
  presetExercise,
  today,
}: {
  exercises: CatalogExercise[];
  goal: Goal | null;
  presetExercise: string | null;
  today: string;
}) {
  const router = useRouter();
  const [type, setType] = useState<GoalType | null>(goal?.type ?? null);
  const [exercise, setExercise] = useState<string | null>(goal?.exercise_id ?? presetExercise);
  const [fields, setFields] = useState<Fields>(() => initialFields(goal, today));
  const [title, setTitle] = useState(goal?.title ?? "");
  const [titleTouched, setTitleTouched] = useState(Boolean(goal));
  const [due, setDue] = useState(goal?.due ?? "");
  const [note, setNote] = useState(goal?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const exerciseInfo = exercises.find((e) => e.code === exercise) ?? null;
  const types = presetExercise && !goal ? GOAL_TYPES.filter(isExerciseGoal) : GOAL_TYPES;
  const set = (patch: Partial<Fields>) => setFields((f) => ({ ...f, ...patch }));

  // Suggested title follows the values until the athlete writes their own.
  const suggested = useMemo(() => {
    if (!type) return "";
    try {
      return suggestTitle({ type, target: buildTarget(type, fields) } as GoalSpec, exerciseInfo?.name);
    } catch {
      return "";
    }
  }, [type, fields, exerciseInfo]);
  const shownTitle = titleTouched ? title : suggested.includes("undefined") || suggested.includes("NaN") ? "" : suggested;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!type) return;
    const finalTitle = shownTitle.trim();
    if (!finalTitle) return setError("Napiš název cíle.");
    const target = buildTarget(type, fields);
    if (Object.values(target).some((v) => typeof v === "number" && !Number.isFinite(v))) {
      return setError("Zadej čísla, třeba 82,5.");
    }
    if (Object.values(target).some((v) => v === undefined)) return setError("Vyplň cílovou hodnotu.");
    setError(null);
    start(async () => {
      const res = await saveGoal({
        ...(goal ? { code: goal.code } : {}),
        title: finalTitle,
        type,
        exercise_id: isExerciseGoal(type) ? exercise : null,
        target,
        due: due || null,
        note: note.trim() || null,
      });
      if (!res.ok) return setError(res.error);
      router.push(
        isExerciseGoal(type) && exerciseInfo
          ? progressHref({ code: exerciseInfo.code, name: exerciseInfo.name })
          : `/cile#${res.code}`,
      );
    });
  }

  // Step 1: type
  if (!type) {
    return (
      <ul className="flex flex-col gap-2">
        {types.map((t) => {
          const Icon = ICONS[t];
          return (
            <li key={t}>
              <button
                type="button"
                onClick={() => setType(t)}
                className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-card px-4 py-3 text-left"
              >
                <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold">{GOAL_TYPE_LABEL[t]}</span>
                  <span className="text-xs leading-snug text-muted-foreground">{GOAL_TYPE_HINT[t]}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  // Step 2: exercise
  if (isExerciseGoal(type) && !exerciseInfo) {
    return (
      <div className="flex flex-col gap-3">
        <ChosenRow label="Typ cíle" value={GOAL_TYPE_LABEL[type]} onChange={goal ? undefined : () => setType(null)} />
        <ExercisePicker exercises={exercises.filter((e) => !e.archived)} onPick={(e) => setExercise(e.code)} />
      </div>
    );
  }

  // Step 3: values
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <ChosenRow label="Typ cíle" value={GOAL_TYPE_LABEL[type]} onChange={goal ? undefined : () => setType(null)} />
        {isExerciseGoal(type) && exerciseInfo ? (
          <ChosenRow label="Cvik" value={exerciseInfo.name} onChange={() => setExercise(null)} />
        ) : null}
      </div>

      <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4">
        <h2 className="font-heading text-[17px] font-bold">Cílová hodnota</h2>
        {type === "e1rm" ? (
          <NumField label="Odhad 1RM" unit="kg" value={fields.kg} onChange={(kg) => set({ kg })} placeholder="100" />
        ) : null}
        {type === "sets_reps_weight" ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              <NumField label="Série" value={fields.sets} onChange={(sets) => set({ sets })} integer />
              <NumField label="Opakování" value={fields.reps} onChange={(reps) => set({ reps })} integer />
              <NumField label="Váha" unit="kg" value={fields.kg} onChange={(kg) => set({ kg })} placeholder="85" />
            </div>
            <NumField
              label="RPE nejvýš (volitelné)"
              value={fields.rpeMax}
              onChange={(rpeMax) => set({ rpeMax })}
              placeholder="8"
              hint="S limitem RPE se počítají jen série se zapsaným RPE do této hodnoty."
            />
          </>
        ) : null}
        {type === "reps" ? (
          <div className="grid grid-cols-2 gap-2">
            <NumField label="Opakování v sérii" value={fields.reps} onChange={(reps) => set({ reps })} integer />
            <NumField
              label="S váhou (volitelné)"
              unit="kg"
              value={fields.kg}
              onChange={(kg) => set({ kg })}
              placeholder="vlastní váha"
            />
          </div>
        ) : null}
        {type === "body_weight" ? (
          <>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1" role="radiogroup" aria-label="Směr">
              {(["up", "down"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={fields.direction === d}
                  onClick={() => set({ direction: d })}
                  className={cn(
                    "h-11 rounded-lg text-sm font-semibold",
                    fields.direction === d ? "bg-card text-foreground" : "text-muted-foreground",
                  )}
                >
                  {d === "up" ? "Nabrat" : "Zhubnout"}
                </button>
              ))}
            </div>
            <NumField
              label="Cílová váha (trend)"
              unit="kg"
              value={fields.kg}
              onChange={(kg) => set({ kg })}
              placeholder="82"
            />
          </>
        ) : null}
        {type === "waist_cm" ? (
          <NumField
            label="Pas nejvýš"
            unit="cm"
            value={fields.maxCm}
            onChange={(maxCm) => set({ maxCm })}
            placeholder="88"
            hint="Počítá se z trendu měření pasu v Profilu. Když jsi teď nad hodnotou, je cíl splněný, až se pod ni dostaneš; jinak na termínu, když ji trend nepřekročil."
          />
        ) : null}
        {type === "workouts_count" ? (
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <NumField label="Počet tréninků" value={fields.count} onChange={(count) => set({ count })} integer placeholder="25" />
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Počítat od</span>
              <input
                type="date"
                value={fields.since}
                onChange={(e) => set({ since: e.target.value || today })}
                className="h-12 w-[9.5rem] rounded-xl border border-input bg-input/30 px-2 text-base [color-scheme:dark]"
              />
            </label>
          </div>
        ) : null}
        {type === "manual" ? (
          <p className="text-sm text-muted-foreground">Splnění označíš sám v přehledu cílů.</p>
        ) : null}
      </section>

      <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Termín (volitelný)</span>
          <span className="flex gap-2">
            <input
              type="date"
              value={due}
              min={goal ? undefined : today}
              onChange={(e) => setDue(e.target.value)}
              className="h-12 min-w-0 flex-1 rounded-xl border border-input bg-input/30 px-3 text-base [color-scheme:dark]"
            />
            {due ? (
              <Button type="button" variant="ghost" className="h-12 rounded-xl" onClick={() => setDue("")}>
                Bez termínu
              </Button>
            ) : null}
          </span>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Název</span>
          <Input
            value={shownTitle}
            maxLength={80}
            onChange={(e) => {
              setTitleTouched(true);
              setTitle(e.target.value);
            }}
            placeholder="např. Bench 100 kg"
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Poznámka (volitelná)</span>
          <textarea
            value={note}
            maxLength={500}
            rows={2}
            onChange={(e) => setNote(e.target.value)}
            className="rounded-xl border border-input bg-input/30 px-3 py-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
        </label>
      </section>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending} className="h-14 rounded-2xl text-[17px] font-bold">
        <Target aria-hidden="true" />
        {pending ? "Ukládám…" : goal ? "Uložit cíl" : "Přidat cíl"}
      </Button>
    </form>
  );
}

function ChosenRow({ label, value, onChange }: { label: string; value: string; onChange?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-2.5">
      <span className="flex min-w-0 flex-col">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="truncate font-semibold">{value}</span>
      </span>
      {onChange ? (
        <Button type="button" variant="ghost" className="h-11 rounded-xl" onClick={onChange}>
          Změnit
        </Button>
      ) : null}
    </div>
  );
}

function NumField({
  label,
  unit,
  value,
  onChange,
  placeholder,
  integer,
  hint,
}: {
  label: string;
  unit?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  integer?: boolean;
  hint?: ReactNode;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <span className="relative">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          inputMode={integer ? "numeric" : "decimal"}
          autoComplete="off"
          placeholder={placeholder}
          className={cn(inputClass, unit && "pr-10")}
        />
        {unit ? (
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
            {unit}
          </span>
        ) : null}
      </span>
      {hint ? <span className="text-xs leading-relaxed text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

/** Strength exercises from the catalog: search and a muscle-group filter. */
function ExercisePicker({ exercises, onPick }: { exercises: CatalogExercise[]; onPick: (e: CatalogExercise) => void }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<MuscleGroup | null>(null);
  const found = searchCatalog(exercises, query);
  const groups = (Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).filter((g) => exercises.some((e) => e.muscleGroup === g));
  const list = (group ? found.filter((e) => e.muscleGroup === group) : found)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, "cs"))
    .slice(0, 80);

  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-card p-4">
      <h2 className="font-heading text-[17px] font-bold">Vyber cvik</h2>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Hledat cvik…"
          className="h-12 rounded-xl pl-10"
        />
      </div>
      {groups.length > 1 ? (
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Partie">
          {[null, ...groups].map((g) => (
            <button
              key={g ?? "all"}
              type="button"
              role="radio"
              aria-checked={group === g}
              onClick={() => setGroup(g)}
              className={cn(
                "h-11 shrink-0 rounded-full px-4 text-sm font-semibold whitespace-nowrap",
                group === g ? "bg-brand-gradient text-primary-foreground" : "bg-secondary text-muted-foreground",
              )}
            >
              {g ? MUSCLE_GROUPS[g] : "Vše"}
            </button>
          ))}
        </div>
      ) : null}
      <ul className="flex flex-col gap-1">
        {list.map((e) => (
          <li key={e.code}>
            <button
              type="button"
              onClick={() => onPick(e)}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-secondary px-3 py-2 text-left"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold">{e.name}</span>
                <span className="text-xs text-muted-foreground">
                  {MUSCLE_GROUPS[e.muscleGroup]} · {EQUIPMENT[e.equipment]}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          </li>
        ))}
        {!list.length ? (
          <li className="px-1 text-sm text-muted-foreground">
            {exercises.length ? "Nic nenalezeno." : "Číselník je prázdný. Cviky přidáš v Nastavení → Číselník cviků."}
          </li>
        ) : null}
      </ul>
    </section>
  );
}
