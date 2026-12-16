"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, FileJson, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Copied = "json" | "text" | null;

const noSubscribe = () => () => {};

/** Share / copy the protocol for the trainer. JSON is what the trainer reads, text is for people. */
export function ExportPanel({ json, text, title }: { json: string; text: string; title: string }) {
  // navigator.share exists only in the browser (and not on most desktops); false while rendering on the server.
  const canShare = useSyncExternalStore(
    noSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );
  const [copied, setCopied] = useState<Copied>(null);
  const [error, setError] = useState<string | null>(null);

  const message = `Protokol z Atlasu: ${title}\n\n\`\`\`json\n${json}\n\`\`\``;

  async function share() {
    setError(null);
    try {
      await navigator.share({ title: `Protokol: ${title}`, text: message });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError("Sdílení se nepovedlo. Zkus „Kopírovat JSON“ a vlož ho trenérovi ručně.");
    }
  }

  async function copy(kind: Exclude<Copied, null>) {
    setError(null);
    try {
      await navigator.clipboard.writeText(kind === "json" ? message : text);
      setCopied(kind);
      setTimeout(() => setCopied((c) => (c === kind ? null : c)), 2000);
    } catch {
      setError("Kopírování se nepovedlo. JSON je níže, dá se označit a zkopírovat ručně.");
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-lg font-bold">Protokol pro trenéra</h2>
        <p className="text-sm text-muted-foreground">
          Pošli ho do Claude projektu Osobní trenér. Nejlíp „Sdílet“ → Claude, nebo zkopíruj a vlož do nové konverzace.
        </p>
      </div>

      {canShare ? (
        <Button onClick={share} className="h-12 rounded-full text-base font-semibold">
          <Share2 aria-hidden="true" />
          Sdílet
        </Button>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant={canShare ? "secondary" : "default"}
          onClick={() => copy("json")}
          className="h-12 rounded-full font-semibold"
        >
          {copied === "json" ? <Check aria-hidden="true" /> : <FileJson aria-hidden="true" />}
          {copied === "json" ? "Zkopírováno" : "Kopírovat JSON"}
        </Button>
        <Button variant="secondary" onClick={() => copy("text")} className="h-12 rounded-full font-semibold">
          {copied === "text" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied === "text" ? "Zkopírováno" : "Kopírovat text"}
        </Button>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <details className="group rounded-2xl bg-secondary">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium text-muted-foreground">
          Zobrazit JSON
        </summary>
        <pre className="max-h-80 overflow-auto px-4 pb-4 text-xs leading-relaxed whitespace-pre-wrap break-all text-muted-foreground select-all">
          {json}
        </pre>
      </details>
    </section>
  );
}
