import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, CircleCheck, MessageSquareQuote, Trophy, Zap } from "lucide-react";
import { getCoachReview, getDaysSinceLast, getPastSessions, getSession, type CoachReview } from "@/lib/data/workout-sessions";
import { getCatalog } from "@/lib/data/exercises";
import { getProgressSets } from "@/lib/data/progress";
import { addToBook, sessionRecords, type RecordBook } from "@/lib/workout/records";
import { buildSummary } from "@/lib/workout/summary";
import type { Protocol } from "@/lib/schemas/protocol";
import { buildProtocol } from "@/lib/workout/protocol";
import {
  SET_KIND_LABEL,
  dateLabel,
  daysSinceLabel,
  fmtRest,
  protocolToText,
  restLabel,
  setLabel,
  statusLabel,
  timeLabel,
} from "@/lib/workout/protocol-text";
import { cn } from "@/lib/utils";
import { SET_ISSUE_LABEL } from "@/lib/workout/skip";
import { DeleteWorkout } from "./delete-button";
import { EditRpe } from "./edit-rpe";
import { EditTimes } from "./edit-times";
import { ExportPanel } from "./export-panel";
import { SummaryView } from "./summary-view";
import { getGame } from "@/lib/data/game";
import { protocolGame } from "@/lib/game/engine";
import { CHALLENGE_RESULT_LABEL, exerciseAnchor } from "@/lib/game/challenges";
import { SessionGamePage } from "./game-page";
import { getReadinessReadings } from "@/lib/data/readiness";
import { checkinReadiness, snapshot } from "@/lib/readiness";
import { ReadinessBadge } from "@/components/readiness";

export const metadata: Metadata = { title: "Souhrn tréninku" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const num = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });

/** Summary of a finished workout with the protocol export for the trainer. */
export default async function WorkoutSummaryPage({ params, searchParams }: PageProps<"/historie/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();

  const loaded = await getSession(id);
  if (!loaded.ok) return <ErrorBox text={loaded.error} />;
  const session = loaded.value;
  if (!session || session.status !== "done") notFound();

  const [days, history, past, catalog, review, game, readings] = await Promise.all([
    getDaysSinceLast(session),
    getProgressSets(),
    getPastSessions(session.startedAt),
    getCatalog(),
    getCoachReview(session.id),
    getGame(),
    getReadinessReadings(),
  ]);
  const readiness = snapshot(
    checkinReadiness(session.checkin),
    "checkin",
    readings.ok ? readings.value : [],
    session.startedAt,
  );
  const state = game.ok ? game.value : null;
  const sessionGame = state?.settings.enabled ? state.sessions.get(session.id) : undefined;
  const latest = state ? [...state.sessions.values()].at(-1)?.sessionId === session.id : false;
  // Records against the workouts before this one; left out when history can't be read.
  let records: ReturnType<typeof sessionRecords> | undefined;
  if (history.ok && catalog.ok) {
    const book: RecordBook = {};
    const before = Date.parse(session.startedAt);
    for (const s of history.value) if (Date.parse(s.startedAt) < before) addToBook(book, s.key, s);
    records = sessionRecords(session.exercises, session.sets, book, catalog.value);
  }
  const protocol = buildProtocol(
    session,
    days.ok ? days.value : null,
    records,
    protocolGame(state, session.id),
    readiness,
  );
  const rest = protocol.rest_summary?.between_sets_avg_s;
  const summary =
    history.ok && past.ok && catalog.ok
      ? buildSummary({
          session,
          history: history.value,
          past: past.value,
          catalog: catalog.value,
          records,
          restBetweenSets: rest != null ? fmtRest(rest) : null,
        })
      : null;
  const json = JSON.stringify(protocol, null, 2);
  const gamePage = query.stranka === "xp" && !!sessionGame && !!state;
  const tabHref = (xp: boolean) => {
    const q = new URLSearchParams();
    if (query.hotovo) q.set("hotovo", "1");
    if (xp) q.set("stranka", "xp");
    const s = q.toString();
    return `/historie/${session.id}${s ? `?${s}` : ""}`;
  };
  const text = protocolToText(protocol);
  // Link from a challenge on the XP page to its exercise on the first page.
  const exerciseHref = (exerciseId: string) => `${tabHref(false)}#${exerciseAnchor(exerciseId)}`;

  return (
    <>
      <Link
        href="/historie"
        className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-muted-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Historie
      </Link>

      <header className="mb-5 flex flex-col gap-0.5">
        <span className="text-[13px] text-muted-foreground">
          {dateLabel(protocol.started_at)}, {timeLabel(protocol.started_at)}–{timeLabel(protocol.finished_at)} ·{" "}
          {daysSinceLabel(protocol.days_since_last)}
        </span>
        <h1 className="font-heading text-[28px] font-bold tracking-tight md:text-4xl">{protocol.workout_title}</h1>
        <span className="text-[13px] text-muted-foreground">
          Délka {protocol.duration_min} min ·{" "}
          {protocol.session_load != null
            ? `RPE ${num.format(protocol.session_rpe ?? 0)} · zátěž ${num.format(protocol.session_load)} AU`
            : "bez RPE, zátěž se nepočítá"}
        </span>
        <div className="-ml-3 flex flex-wrap items-start">
          <EditTimes id={session.id} startedAt={protocol.started_at} finishedAt={protocol.finished_at} />
          <EditRpe id={session.id} sessionRpe={protocol.session_rpe} />
        </div>
      </header>

      <div className="flex flex-col gap-5">
        {query.hotovo ? (
          <p className="flex items-center gap-2.5 rounded-2xl bg-card px-4 py-3 text-sm font-medium">
            <CircleCheck className="size-5 shrink-0 text-primary" aria-hidden="true" />
            Trénink uložený. Dobrá práce! Teď ho pošli trenérovi.
          </p>
        ) : null}

        {sessionGame ? (
          <nav aria-label="Stránky souhrnu" className="grid grid-cols-2 gap-1 rounded-2xl bg-card p-1">
            <Link
              href={tabHref(false)}
              replace
              scroll={false}
              aria-current={!gamePage ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center justify-center rounded-xl text-sm font-semibold",
                !gamePage ? "bg-brand-gradient text-primary-foreground" : "text-muted-foreground",
              )}
            >
              Vysvědčení
            </Link>
            <Link
              href={tabHref(true)}
              replace
              scroll={false}
              aria-current={gamePage ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold",
                gamePage ? "bg-brand-gradient text-primary-foreground" : "text-muted-foreground",
              )}
            >
              XP a postup
              <span className={cn("rounded-full px-1.5 text-xs", gamePage ? "bg-black/15" : "bg-primary/15 text-primary")}>
                +{sessionGame.xp.total}
              </span>
            </Link>
          </nav>
        ) : null}
        {!game.ok ? <ErrorBox text={game.error} /> : null}

        {gamePage && sessionGame && state ? (
          <SessionGamePage state={state} game={sessionGame} latest={latest} exerciseHref={exerciseHref} />
        ) : (
        <>
        {summary ? (
          <SummaryView summary={summary} />
        ) : (
          <>
            <ErrorBox
              text={`Srovnání s minulými tréninky se nepodařilo načíst: ${[history, past, catalog]
                .map((r) => (r.ok ? null : r.error))
                .filter(Boolean)
                .join(" · ")}`}
            />
            <Stats protocol={protocol} />
          </>
        )}
        {review ? <Review review={review} /> : null}
        <ExportPanel json={json} text={text} title={protocol.workout_title} />
        <Exercises protocol={protocol} challengeTexts={session.exercises.map((ex) => ({ id: ex.id, text: ex.challenge?.text }))} />

        <section className="flex flex-col gap-2 rounded-3xl bg-card p-5 text-sm">
          <h2 className="font-heading text-lg font-bold">Check-in a poznámky</h2>
          {protocol.readiness ? <ReadinessBadge readiness={protocol.readiness} /> : null}
          <p>
            Spánek {protocol.checkin.sleep}/5 · energie {protocol.checkin.energy}/5 · svalovka{" "}
            {protocol.checkin.soreness}/5
            {protocol.checkin.body_weight_kg !== undefined ? ` · váha ${num.format(protocol.checkin.body_weight_kg)} kg` : ""}
          </p>
          {protocol.checkin.pain ? <p className="text-muted-foreground">Bolí: {protocol.checkin.pain}</p> : null}
          {protocol.checkin.note ? <p className="text-muted-foreground">{protocol.checkin.note}</p> : null}
          {protocol.notes ? <p className="text-muted-foreground">Po tréninku: {protocol.notes}</p> : null}
        </section>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Pauza = čas od dokončení série do dokončení další. U výdrží a kardia se odečte jejich délka, u sérií na
          opakování je v ní i provedení další série (obvykle 20–60 s).
        </p>

        <DeleteWorkout id={session.id} />
        </>
        )}
      </div>
    </>
  );
}

/** Evaluation the coach wrote through its connector. */
function Review({ review }: { review: CoachReview }) {
  return (
    <section className="flex flex-col gap-2 rounded-3xl bg-card p-5 text-sm">
      <h2 className="flex items-center gap-2 font-heading text-lg font-bold">
        <MessageSquareQuote className="size-5 text-primary" aria-hidden="true" />
        Hodnocení trenéra
      </h2>
      <p className="whitespace-pre-line leading-relaxed">{review.text}</p>
      {review.writtenAt ? (
        <span className="text-xs text-muted-foreground">
          {dateLabel(review.writtenAt)}, {timeLabel(review.writtenAt)}
        </span>
      ) : null}
    </section>
  );
}

function Stats({ protocol }: { protocol: Protocol }) {
  const strengthSets = protocol.exercises.flatMap((ex) => (ex.type === "strength" ? ex.sets : [])).filter((s) => !s.skipped);
  const volume = strengthSets.reduce((sum, s) => sum + (s.reps ?? 0) * (s.weight_kg ?? 0), 0);
  const rest = protocol.rest_summary;

  const items = [
    { label: "Čas", value: `${protocol.duration_min} min` },
    { label: "Série", value: String(strengthSets.length) },
    { label: "Objem", value: `${num.format(Math.round(volume))} kg` },
    { label: "Celkové RPE", value: protocol.session_rpe !== null ? `${num.format(protocol.session_rpe)}/10` : "–" },
    { label: "Zátěž", value: protocol.session_load != null ? `${num.format(protocol.session_load)} AU` : "–" },
    {
      label: "Pauza mezi sériemi",
      value: rest?.between_sets_avg_s != null ? `⌀ ${fmtRest(rest.between_sets_avg_s)}` : "–",
    },
    {
      label: "Pauza mezi cviky",
      value: rest?.between_exercises_avg_s != null ? `⌀ ${fmtRest(rest.between_exercises_avg_s)}` : "–",
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-2 md:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-0.5 rounded-2xl bg-card px-4 py-3">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="font-heading text-xl font-bold">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Exercises({
  protocol,
  challengeTexts,
}: {
  protocol: Protocol;
  /** Session exercise ids and challenge texts, in the same order as protocol.exercises. */
  challengeTexts: { id: string; text?: string }[];
}) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-[13px] font-semibold text-muted-foreground">Cviky v pořadí, jak jsi je odcvičil</h2>
      <ol className="flex flex-col gap-2">
        {protocol.exercises.map((ex, i) => {
          const off = ex.status === "skipped";
          const ref = challengeTexts[i];
          return (
            <li
              key={`${i}-${ex.name}`}
              id={ref ? exerciseAnchor(ref.id) : undefined}
              className={cn(
                "flex scroll-mt-4 flex-col gap-2 rounded-2xl bg-card px-4 py-3 target:ring-2 target:ring-primary",
                off && "opacity-60",
              )}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{ex.replaced_with ?? ex.name}</span>
                <span className={cn("shrink-0 text-xs", ex.status === "done" ? "text-primary" : "text-muted-foreground")}>
                  {ex.replaced_with ? `místo ${ex.name}` : statusLabel(ex)}
                </span>
              </div>
              {ex.added || ex.superset ? (
                <p className="-mt-1.5 text-xs text-muted-foreground">
                  {[ex.added ? "přidáno v posilovně" : null, ex.superset ? `supersérie ${ex.superset}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              ) : null}

              {ex.type === "cardio" ? (
                ex.duration_min != null ? (
                  <p className="text-sm">
                    {[
                      `${num.format(ex.duration_min)} min`,
                      ex.distance_km != null ? `${num.format(ex.distance_km)} km` : null,
                      ex.avg_hr != null ? `⌀ tep ${ex.avg_hr}` : null,
                      ex.max_hr != null ? `max ${ex.max_hr}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    {ex.rest_s != null ? (
                      <span className="block text-xs text-muted-foreground">{restLabel(ex.rest_s, undefined, true)}</span>
                    ) : null}
                  </p>
                ) : null
              ) : ex.sets.length ? (
                <ul className="flex flex-col gap-1.5">
                  {ex.sets.map((set, j) => {
                    const rest = restLabel(set.rest_s, set.rest_planned_s, j === ex.sets.length - 1);
                    return (
                      <li key={j} className={cn("flex flex-col text-sm", set.skipped && "text-muted-foreground")}>
                        <span>
                          <span className="text-muted-foreground">{SET_KIND_LABEL[set.kind]}:</span> {setLabel(set)}
                          {set.planned === null ? <span className="text-muted-foreground"> · navíc</span> : null}
                          {set.records?.length ? (
                            <span className="ml-1.5 inline-flex items-center gap-1 rounded-md bg-primary/15 px-1.5 py-0.5 align-middle text-xs font-semibold text-primary">
                              <Trophy className="size-3" aria-hidden="true" />
                              Rekord
                            </span>
                          ) : null}
                        </span>
                        {rest ? (
                          <span
                            className={cn(
                              "text-xs",
                              j === ex.sets.length - 1 ? "text-info" : "text-muted-foreground",
                            )}
                          >
                            {rest}
                          </span>
                        ) : null}
                        {set.issues?.length ? (
                          <span className="text-xs text-destructive">
                            {set.issues.map((i) => SET_ISSUE_LABEL[i]).join(", ")}
                          </span>
                        ) : null}
                        {set.note ? <span className="text-xs text-muted-foreground">{set.note}</span> : null}
                      </li>
                    );
                  })}
                </ul>
              ) : null}

              {ex.challenge ? (
                <div className="flex items-start gap-2 rounded-xl bg-secondary px-3 py-2 text-xs">
                  <Zap className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span>
                      <span className="font-semibold">Výzva: {ex.challenge.title}</span>
                      <span className={ex.challenge.result === "completed" ? "text-primary" : "text-muted-foreground"}>
                        {" "}
                        · {CHALLENGE_RESULT_LABEL[ex.challenge.result]}
                        {ex.challenge.xp_awarded ? ` · +${ex.challenge.xp_awarded} XP` : ""}
                      </span>
                    </span>
                    {ref?.text ? <span className="text-muted-foreground">{ref.text}</span> : null}
                  </span>
                </div>
              ) : null}
              {ex.pain ? <p className="text-xs text-destructive">Bolest: {ex.pain}</p> : null}
              {ex.status === "skipped" && ex.skip_note ? (
                <p className="text-xs text-muted-foreground">{ex.skip_note}</p>
              ) : null}
              {ex.notes ? <p className="text-xs text-muted-foreground">{ex.notes}</p> : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ErrorBox({ text }: { text: string }) {
  return (
    <p className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">{text}</p>
  );
}
