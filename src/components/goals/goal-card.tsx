import Link from "next/link";
import { CalendarClock, CircleCheck, ChevronRight, Target } from "lucide-react";
import type { GoalWithProgress } from "@/lib/data/goals";
import { daysLeftLabel } from "@/lib/goals/evaluate";
import { fmtDue } from "@/lib/goals/schema";
import { progressHref } from "@/lib/progress/stats";
import { cn } from "@/lib/utils";

/** Where a goal card leads: the exercise detail for exercise goals, otherwise the goals page. */
export function goalHref(goal: GoalWithProgress) {
  return goal.exercise_id ? progressHref({ code: goal.exercise_id, name: goal.exerciseName ?? "" }) : `/cile#${goal.code}`;
}

/** One goal: title, current value against the target, progress bar and the deadline. */
export function GoalCard({
  goal,
  today,
  href,
  compact,
}: {
  goal: GoalWithProgress;
  today: string;
  /** Default: goalHref(goal). null = no link. */
  href?: string | null;
  compact?: boolean;
}) {
  const p = goal.progress;
  const achieved = goal.status === "achieved";
  const dropped = goal.status === "dropped";
  const pct = Math.round((achieved ? 1 : (p.fraction ?? 0)) * 100);
  const deadline =
    goal.status === "active" ? daysLeftLabel(p.daysLeft) : goal.due ? `termín ${fmtDue(goal.due, today)}` : null;
  const target = href === undefined ? goalHref(goal) : href;

  const body = (
    <>
      <div className="flex items-start gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={cn("font-semibold leading-snug", dropped && "text-muted-foreground line-through")}>
            {goal.title}
          </span>
          {!compact && goal.exerciseName && !goal.title.includes(goal.exerciseName) ? (
            <span className="truncate text-xs text-muted-foreground">{goal.exerciseName}</span>
          ) : null}
        </span>
        {target ? <ChevronRight className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
      </div>

      {p.fraction !== null || achieved ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="tabular-nums">
              <span className={cn("font-heading font-bold", p.over && "text-destructive")}>{p.valueLabel || "–"}</span>
              {p.targetLabel ? <span className="text-muted-foreground"> / {p.targetLabel}</span> : null}
            </span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{pct} %</span>
          </div>
          <span
            className="h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-label={`Plnění cíle ${goal.title}`}
          >
            <span
              className={cn("block h-full rounded-full", p.over ? "bg-destructive" : achieved ? "bg-success" : "bg-brand-gradient")}
              style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
            />
          </span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {achieved ? (
          <span className="flex items-center gap-1 text-success">
            <CircleCheck className="size-3.5" aria-hidden="true" />
            Splněno{goal.achieved_at ? ` ${fmtDue(goal.achieved_at, today)}` : ""}
          </span>
        ) : dropped ? (
          <span>Vyřazeno</span>
        ) : null}
        {deadline ? (
          <span className={cn("flex items-center gap-1", p.daysLeft !== null && p.daysLeft < 0 && goal.status === "active" && "text-warning")}>
            <CalendarClock className="size-3.5" aria-hidden="true" />
            {deadline}
            {goal.status === "active" && goal.due ? ` (${fmtDue(goal.due, today)})` : ""}
          </span>
        ) : null}
        {p.fraction === null && goal.status === "active" ? (
          <span className="flex items-center gap-1">
            <Target className="size-3.5" aria-hidden="true" />
            splnění označíš ručně
          </span>
        ) : null}
      </div>
    </>
  );

  const className = "flex flex-col gap-2.5 rounded-[20px] bg-card px-4 py-3.5";
  return target ? (
    <Link href={target} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
