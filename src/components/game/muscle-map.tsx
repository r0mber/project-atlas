"use client";

import { useState } from "react";
import { BACK, BODY_IMAGE, BODY_SIZE, FRONT, type MapGroup } from "@/lib/game/body-paths";
import type { MapGroupState, RecoveryStatus } from "@/lib/game/recovery";
import { cn } from "@/lib/utils";
import { fmtXp } from "./level-ring";


const COLOR: Record<RecoveryStatus, string> = {
  loaded: "var(--warning)",
  recovering: "color-mix(in oklab, var(--warning) 55%, var(--muted-foreground))",
  ready: "var(--primary)",
  neglected: "var(--muted-foreground)",
  never: "var(--muted-foreground)",
};

const STATUS_LABEL: Record<RecoveryStatus, string> = {
  loaded: "Zatížená",
  recovering: "Regeneruje",
  ready: "Připravená",
  neglected: "Zanedbaná",
  never: "Zatím netrénovaná",
};

const dim = (s: RecoveryStatus) => s === "neglected" || s === "never";
const sets = (n: number) => (n === 1 ? "série" : n >= 2 && n <= 4 ? "série" : "sérií");

function statusText(g: MapGroupState) {
  if (g.status === "loaded" || g.status === "recovering") {
    const h = g.hoursLeft;
    const left = h >= 36 ? `~${Math.round(h / 24)} ${Math.round(h / 24) >= 2 ? "dny" : "den"}` : `~${h} h`;
    return `${STATUS_LABEL[g.status]} · ${left}`;
  }
  if (g.status === "neglected" && g.daysSince !== null) return `${STATUS_LABEL.neglected} · ${g.daysSince} dní`;
  return STATUS_LABEL[g.status];
}

function lastText(days: number | null) {
  if (days === null) return "nikdy";
  if (days === 0) return "dnes";
  if (days === 1) return "včera";
  return `před ${days} dny`;
}

const ORDER: Record<RecoveryStatus, number> = { ready: 0, recovering: 1, loaded: 2, neglected: 3, never: 4 };

/**
 * Muscle map (US42 + US48), variant A: the futuristic body picture from the front and the back with each muscle
 * tinted by recovery, then every muscle group as a row with its level, title, XP bar and recovery.
 * Tapping a muscle or a row opens the row's details.
 */
export function MuscleMap({ groups }: { groups: MapGroupState[] }) {
  const visible = groups.filter((g) => !g.hidden).sort((a, b) => ORDER[a.status] - ORDER[b.status] || b.level - a.level);
  const byGroup = new Map(groups.map((g) => [g.group, g]));
  const [selected, setSelected] = useState<MapGroup | null>(null);
  const toggle = (g: MapGroup) => setSelected((cur) => (cur === g ? null : g));

  const figure = (view: "front" | "back") => {
    const list = view === "front" ? FRONT : BACK;
    return (
      <figure className="m-0 flex flex-col items-center gap-1">
        <svg
          viewBox={`0 0 ${BODY_SIZE.width} ${BODY_SIZE.height}`}
          className="h-[300px] w-[171px] [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent),linear-gradient(transparent,black_5%,black_93%,transparent)]"
          role="img"
          aria-label={`Postava ${view === "front" ? "zepředu" : "zezadu"}, barvy podle regenerace partií`}
        >
          <image href={BODY_IMAGE[view]} width={BODY_SIZE.width} height={BODY_SIZE.height} />
          {list.map((m, i) => {
            const st = byGroup.get(m.group);
            if (!st || st.hidden) return null;
            return (
              <path
                key={i}
                d={m.d}
                fill={COLOR[st.status]}
                fillOpacity={0.55}
                style={{ mixBlendMode: "color" }}
                onClick={() => toggle(m.group)}
                className="cursor-pointer"
              />
            );
          })}
          {list
            .filter((m) => m.group === selected)
            .map((m, i) => (
              <path key={`o${i}`} d={m.d} fill="none" stroke="var(--foreground)" strokeWidth={4} pointerEvents="none" />
            ))}
        </svg>
        <figcaption className="text-xs text-muted-foreground">{view === "front" ? "Zepředu" : "Zezadu"}</figcaption>
      </figure>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl bg-[radial-gradient(circle_at_50%_40%,color-mix(in_oklab,var(--primary)_12%,transparent)_0%,transparent_70%)]">
        <div className="flex justify-center">
          {figure("front")}
          {figure("back")}
        </div>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          {(["loaded", "recovering", "ready", "neglected"] as const).map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px]" style={{ background: COLOR[s], opacity: dim(s) ? 0.5 : 1 }} aria-hidden="true" />
              {s === "loaded" ? "Zatížená (čerstvě)" : s === "recovering" ? "Regeneruje" : s === "ready" ? "Připravená" : "Zanedbaná"}
            </li>
          ))}
        </ul>
      </div>

      <ul className="flex flex-col gap-2">
        {visible.map((g) => (
          <li key={g.group}>
            <Row g={g} open={g.group === selected} onToggle={() => toggle(g.group)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Row({ g, open, onToggle }: { g: MapGroupState; open: boolean; onToggle: () => void }) {
  const share = g.levelSize ? Math.min(1, g.intoLevel / g.levelSize) : 0;
  return (
    <div className={cn("rounded-2xl bg-secondary", open && "ring-1 ring-primary")}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl font-heading text-xl font-bold",
            dim(g.status) ? "bg-muted text-muted-foreground" : "bg-brand-gradient text-primary-foreground",
          )}
        >
          {g.level}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-baseline justify-between gap-2 text-sm">
            <span className="min-w-0 truncate">
              <span className="font-semibold">{g.label}</span>
              <span className="text-muted-foreground"> · {g.title}</span>
            </span>
            <span className="shrink-0 text-xs" style={{ color: COLOR[g.status] }}>
              {statusText(g)}
            </span>
          </span>
          <span className="h-1.5 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-brand-gradient" style={{ width: `${Math.round(share * 100)}%` }} />
          </span>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {fmtXp(g.intoLevel)} / {fmtXp(g.levelSize)} XP · {g.setsToNext} {sets(g.setsToNext)} do levelu {g.level + 1}
            {g.nextTitle !== g.title ? ` (${g.nextTitle})` : ""}
          </span>
        </span>
      </button>
      {open ? (
        <div className="flex flex-col gap-2.5 px-3 pb-3">
          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Regenerace</span>
              <span className="tabular-nums">{Math.round(g.recovery * 100)} %</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full" style={{ width: `${Math.round(g.recovery * 100)}%`, background: COLOR[g.status] }} />
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-2">
            {[
              { k: "Naposledy", v: lastText(g.daysSince) },
              { k: "Série za 7 dní", v: String(g.weekSets) },
              { k: "Celkem sérií", v: String(g.totalSets) },
            ].map((x) => (
              <div key={x.k} className="flex flex-col gap-0.5 rounded-xl bg-card p-2.5">
                <dt className="text-[11px] text-muted-foreground">{x.k}</dt>
                <dd className="text-sm font-semibold">{x.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </div>
  );
}
