import "server-only";
import { db } from "@/lib/db";
import { describeSessionError } from "@/lib/data/workout-sessions";
import { checkinReadiness, type ReadinessReading } from "@/lib/readiness";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const PAGE = 1000;

/**
 * All readiness readings, oldest first. Today: one per finished workout, from its check-in.
 * A watch source (US40) will add its own readings here, never mixed with check-ins.
 */
export async function getReadinessReadings(): Promise<Result<ReadinessReading[]>> {
  const { supabase } = await db();
  const out: ReadinessReading[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("workout_sessions")
      .select("started_at, checkin")
      .eq("status", "done")
      .order("started_at")
      .range(from, from + PAGE - 1);
    if (error) return { ok: false, error: describeSessionError(error) };
    for (const r of data ?? []) {
      const c = r.checkin as { sleep?: unknown; energy?: unknown; soreness?: unknown } | null;
      const sleep = Number(c?.sleep);
      const energy = Number(c?.energy);
      const soreness = Number(c?.soreness);
      if (![sleep, energy, soreness].every((n) => Number.isFinite(n) && n >= 1 && n <= 5)) continue;
      out.push({ at: r.started_at, score: checkinReadiness({ sleep, energy, soreness }), source: "checkin" });
    }
    if (!data || data.length < PAGE) break;
  }
  return { ok: true, value: out };
}
