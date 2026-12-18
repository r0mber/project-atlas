"use client";

import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { czechVoice, saveVoiceSettings, speak, useVoiceSettings, VOICE_LEADS, voiceSupported } from "@/lib/voice";
import { restCueExample } from "@/lib/workout/voice-cue";

type Support = "unknown" | "none" | "no-czech" | "ok";

/** Settings card for the voice cue during rest. Stored on this device only. */
export function VoiceSettings() {
  const voice = useVoiceSettings();
  const [support, setSupport] = useState<Support>("unknown");

  useEffect(() => {
    if (!voiceSupported()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability is only known after hydration
      setSupport("none");
      return;
    }
    const check = () => setSupport(czechVoice() ? "ok" : "no-czech");
    check();
    // Voices load asynchronously in Chrome.
    window.speechSynthesis.addEventListener("voiceschanged", check);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", check);
  }, []);

  return (
    <section className="mb-4 flex flex-col gap-5 rounded-[20px] border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <Volume2 className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <h2 className="flex-1 font-heading text-lg font-semibold">Hlasové hlášení</h2>
      </div>

      <label className="flex min-h-11 items-center gap-3">
        <span className="flex flex-1 flex-col">
          <span className="font-semibold">Hlásit konec pauzy a další sérii</span>
          <span className="text-xs text-muted-foreground">
            Třeba „{restCueExample(voice.leadS)}“ Platí pro tento telefon. V tréninku jde vypnout i ikonou reproduktoru u pauzy.
          </span>
        </span>
        <input
          type="checkbox"
          className="size-6 accent-[var(--primary)]"
          checked={voice.on}
          onChange={(e) => saveVoiceSettings({ on: e.target.checked })}
        />
      </label>

      <div className={cn("flex flex-col gap-2", !voice.on && "opacity-50")}>
        <span className="text-sm font-semibold">Kolik sekund před koncem</span>
        <div className="flex gap-2" role="radiogroup" aria-label="Kolik sekund před koncem pauzy hlásit">
          {VOICE_LEADS.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={voice.leadS === s}
              disabled={!voice.on}
              onClick={() => saveVoiceSettings({ leadS: s })}
              className={cn(
                "h-11 flex-1 rounded-xl border text-sm font-semibold tabular-nums",
                voice.leadS === s ? "border-primary bg-primary/15 text-primary" : "border-border bg-secondary text-foreground",
              )}
            >
              {s} s
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Button
          variant="secondary"
          className="h-11 self-start rounded-xl"
          disabled={support === "none"}
          onClick={() => speak(restCueExample(voice.leadS))}
        >
          <Volume2 aria-hidden="true" />
          Vyzkoušet
        </Button>
        {support === "none" ? (
          <span className="text-xs text-muted-foreground">Tenhle prohlížeč neumí číst nahlas.</span>
        ) : support === "no-czech" ? (
          <span className="text-xs text-muted-foreground">
            V telefonu není český hlas, čtení může znít divně. Na Androidu: Nastavení → Usnadnění → Převod textu na řeč → Google, stáhnout češtinu.
          </span>
        ) : null}
      </div>
    </section>
  );
}
