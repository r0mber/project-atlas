"use client";

import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { Archive, ArchiveRestore, ChevronRight, Download, FileInput, Plus, Search, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ExerciseFields, emptyDraft, type ExerciseDraft } from "@/components/exercise-fields";
import { Sheet } from "@/app/trenink/_components/sheet";
import {
  EQUIPMENT,
  EXERCISE_TYPES,
  MUSCLE_GROUPS,
  catalogMarkdown,
  searchCatalog,
  type CatalogExercise,
  type MuscleGroup,
} from "@/lib/exercises/catalog";
import { createExercise, importCatalog, updateCatalogExercise } from "./actions";

const FILE_NAME = "atlas-cviky.md";
const noSubscribe = () => () => {};

type Editing = { id: string | null; draft: ExerciseDraft; code?: string; archived?: boolean };

export function CatalogManager({ initial }: { initial: CatalogExercise[] }) {
  const [catalog, setCatalog] = useState(initial);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const active = catalog.filter((e) => !e.archived);
  const archived = catalog.filter((e) => e.archived);
  const found = useMemo(() => searchCatalog(active, query), [active, query]);

  function open(e: CatalogExercise) {
    setError(null);
    setEditing({
      id: e.id,
      code: e.code,
      archived: e.archived,
      draft: { name: e.name, type: e.type, muscleGroup: e.muscleGroup, equipment: e.equipment },
    });
  }

  function save(patch?: { archived: boolean }) {
    if (!editing) return;
    setError(null);
    startTransition(async () => {
      const { name, muscleGroup, equipment } = editing.draft;
      const result = editing.id
        ? await updateCatalogExercise(editing.id, patch ?? { name, muscleGroup, equipment })
        : await createExercise(editing.draft);
      if (!result.ok) return setError(result.error);
      setCatalog((prev) => {
        const rest = prev.filter((e) => e.id !== result.value.id);
        return [...rest, result.value].sort((a, b) => a.name.localeCompare(b.name, "cs"));
      });
      setEditing(null);
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <TrainerExport catalog={active} />
      <TrainerImport
        onAdded={(added) =>
          setCatalog((prev) => [...prev, ...added].sort((a, b) => a.name.localeCompare(b.name, "cs")))
        }
      />

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Hledat (${active.length} cviků)`}
            className="h-12 rounded-xl pl-10"
          />
        </div>
        <Button
          className="h-12 rounded-xl"
          onClick={() => {
            setError(null);
            setEditing({ id: null, draft: emptyDraft("strength", query.trim()) });
          }}
        >
          <Plus aria-hidden="true" />
          Přidat
        </Button>
      </div>

      {(Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).map((group) => {
        const items = found.filter((e) => e.muscleGroup === group);
        if (!items.length) return null;
        return (
          <section key={group} className="flex flex-col gap-2">
            <h2 className="text-[13px] font-semibold text-muted-foreground">
              {MUSCLE_GROUPS[group]} ({items.length})
            </h2>
            <ul className="flex flex-col gap-1.5">
              {items.map((e) => (
                <ExerciseRow key={e.id} exercise={e} onOpen={() => open(e)} />
              ))}
            </ul>
          </section>
        );
      })}
      {!found.length ? <p className="text-sm text-muted-foreground">Nic nenalezeno.</p> : null}

      {archived.length ? (
        <details className="rounded-2xl bg-card">
          <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-medium text-muted-foreground">
            Archivované ({archived.length})
          </summary>
          <ul className="flex flex-col gap-1.5 px-2 pb-2">
            {archived.map((e) => (
              <ExerciseRow key={e.id} exercise={e} onOpen={() => open(e)} />
            ))}
          </ul>
        </details>
      ) : null}

      {editing ? (
        <Sheet title={editing.id ? "Upravit cvik" : "Nový cvik"} onClose={() => setEditing(null)}>
          <ExerciseFields
            value={editing.draft}
            onChange={(draft) => setEditing({ ...editing, draft })}
            typeLocked={editing.id !== null}
          />
          {editing.code ? (
            <p className="text-xs text-muted-foreground">
              Kód pro trenéra: <code className="text-foreground">{editing.code}</code> (nemění se, ani když cvik
              přejmenuješ; starý název si appka pamatuje).
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">Kód pro trenéra se vytvoří z názvu a už se nezmění.</p>
          )}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <Button
            className="h-12 rounded-2xl font-bold"
            disabled={!editing.draft.name.trim() || pending}
            onClick={() => save()}
          >
            {editing.id ? "Uložit" : "Přidat do číselníku"}
          </Button>
          {editing.id ? (
            <Button
              variant="ghost"
              className="h-11 rounded-2xl text-muted-foreground"
              disabled={pending}
              onClick={() => save({ archived: !editing.archived })}
            >
              {editing.archived ? <ArchiveRestore aria-hidden="true" /> : <Archive aria-hidden="true" />}
              {editing.archived ? "Vrátit z archivu" : "Archivovat (skrýt z výběru, historie zůstane)"}
            </Button>
          ) : null}
        </Sheet>
      ) : null}
    </div>
  );
}

function ExerciseRow({ exercise: e, onOpen }: { exercise: CatalogExercise; onOpen: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-card px-4 py-2 text-left"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={e.type === "cardio" ? "truncate font-semibold text-info" : "truncate font-semibold"}>
            {e.name}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {e.type === "cardio" ? EXERCISE_TYPES.cardio : EQUIPMENT[e.equipment]} · {e.code}
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    </li>
  );
}

/** The catalog as a Markdown file for the trainer's Claude project knowledge. */
function TrainerExport({ catalog }: { catalog: CatalogExercise[] }) {
  const canShareFiles = useSyncExternalStore(
    noSubscribe,
    () => typeof navigator.canShare === "function",
    () => false,
  );
  const [error, setError] = useState<string | null>(null);

  function file() {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" }).format(new Date());
    return new File([catalogMarkdown(catalog, today)], FILE_NAME, { type: "text/markdown" });
  }

  function download() {
    const url = URL.createObjectURL(file());
    const a = document.createElement("a");
    a.href = url;
    a.download = FILE_NAME;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function share() {
    setError(null);
    const f = file();
    try {
      if (!navigator.canShare({ files: [f] })) return download();
      await navigator.share({ files: [f], title: FILE_NAME });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError("Sdílení se nepovedlo, zkus „Stáhnout“.");
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-lg font-bold">Pro trenéra</h2>
        <p className="text-sm text-muted-foreground">
          Soubor {FILE_NAME} nahraj do znalostí Claude projektu Osobní trenér (starý nahraď). Trenér pak v plánu
          používá kódy z číselníku. Stačí po přidání nových cviků.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {canShareFiles ? (
          <Button onClick={share} className="h-12 rounded-full font-semibold">
            <Share2 aria-hidden="true" />
            Sdílet
          </Button>
        ) : null}
        <Button
          variant={canShareFiles ? "secondary" : "default"}
          onClick={download}
          className={canShareFiles ? "h-12 rounded-full font-semibold" : "col-span-2 h-12 rounded-full font-semibold"}
        >
          <Download aria-hidden="true" />
          Stáhnout
        </Button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </section>
  );
}

/** Paste the exercise list the trainer made (atlas.exercises/v1); new exercises are added. */
function TrainerImport({ onAdded }: { onAdded: (added: CatalogExercise[]) => void }) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setMessage(null);
    startTransition(async () => {
      const result = await importCatalog(text);
      if (!result.ok) return setMessage({ ok: false, text: result.error });
      const { added, existing } = result.value;
      onAdded(added);
      setText("");
      setMessage({
        ok: true,
        text:
          `Přidáno ${added.length} ${added.length === 1 ? "cvik" : added.length > 1 && added.length < 5 ? "cviky" : "cviků"}.` +
          (existing.length ? ` Už v číselníku bylo: ${existing.length} (nechal jsem je beze změny).` : ""),
      });
    });
  }

  return (
    <details className="group rounded-3xl bg-card">
      <summary className="flex min-h-14 cursor-pointer items-center gap-2 px-5 font-heading text-lg font-bold">
        <FileInput className="size-5 text-primary" aria-hidden="true" />
        Import od trenéra
      </summary>
      <div className="flex flex-col gap-3 px-5 pb-5">
        <p className="text-sm text-muted-foreground">
          Požádej trenéra o seznam cviků pro tvoji posilovnu (prompt je v docs/trainer/prompt-ciselnik.md) a vlož sem
          jeho JSON. Nové cviky se přidají, ty co už v číselníku jsou, zůstanou beze změny.
        </p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='{"schema": "atlas.exercises/v1", "exercises": [ … ] }'
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          className="min-h-36 w-full rounded-2xl border border-input bg-background px-4 py-3 font-mono text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
        />
        {message ? (
          <p role="status" className={message.ok ? "text-sm text-primary" : "text-sm text-destructive"}>
            {message.text}
          </p>
        ) : null}
        <Button className="h-12 rounded-2xl font-bold" disabled={!text.trim() || pending} onClick={submit}>
          Přidat do číselníku
        </Button>
      </div>
    </details>
  );
}
