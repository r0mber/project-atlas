import { useSyncExternalStore } from "react";

/**
 * Voice cue during rest (US41). Setting lives in localStorage on this device:
 * it is about the phone's speaker, not about the training data.
 */
export type VoiceSettings = { on: boolean; leadS: number };

export const VOICE_LEADS = [5, 10, 15] as const;
const KEY = "atlas.voice";
const CHANGE = "atlas-voice-change";
const DEFAULTS: VoiceSettings = { on: true, leadS: 10 };

let cachedRaw: string | null | undefined;
let cached: VoiceSettings = DEFAULTS;

function read(): VoiceSettings {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return DEFAULTS;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<VoiceSettings>) : {};
    cached = {
      on: typeof parsed.on === "boolean" ? parsed.on : DEFAULTS.on,
      leadS: VOICE_LEADS.includes(parsed.leadS as (typeof VOICE_LEADS)[number]) ? parsed.leadS! : DEFAULTS.leadS,
    };
  } catch {
    cached = DEFAULTS;
  }
  return cached;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

export function useVoiceSettings() {
  return useSyncExternalStore(subscribe, read, () => DEFAULTS);
}

export function saveVoiceSettings(patch: Partial<VoiceSettings>) {
  const next = { ...read(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode etc.: the setting just won't stick.
  }
  window.dispatchEvent(new Event(CHANGE));
  if (!next.on) window.speechSynthesis?.cancel();
}

export function voiceSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

/** A Czech voice installed on the device, if any (the list may load late). */
export function czechVoice(): SpeechSynthesisVoice | null {
  if (!voiceSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === "cs-cz" && v.localService) ??
    voices.find((v) => v.lang.toLowerCase().startsWith("cs")) ??
    null
  );
}

/** Keeps the utterance alive: Chrome can garbage-collect it mid-sentence and stay silent. */
let current: SpeechSynthesisUtterance | null = null;
/** A cue that starts later than this is out of date. */
const STALE_MS = 4000;

/** Reads `text` out loud in Czech. Cuts off anything still being read. */
export function speak(text: string) {
  if (!voiceSupported()) return;
  try {
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "cs-CZ";
    const voice = czechVoice();
    if (voice) utterance.voice = voice;
    utterance.rate = 1.05;
    utterance.onend = () => {
      if (current === utterance) current = null;
    };
    // Chrome on Android can hold an utterance in its queue and play it much later,
    // e.g. at the next rest. A late cue names the wrong exercise, so drop it.
    const createdAt = Date.now();
    utterance.onstart = () => {
      if (current !== utterance || Date.now() - createdAt > STALE_MS) synth.cancel();
    };
    current = utterance;
    const start = () => {
      // Chrome on Android can be left "paused" after the app was in the background.
      synth.resume();
      synth.speak(utterance);
    };
    if (synth.speaking || synth.pending || synth.paused) {
      synth.cancel();
      // speak() right after cancel() is sometimes dropped by Chrome.
      setTimeout(start, 100);
    } else {
      start();
    }
  } catch {
    // Speech is a bonus; the beep and vibration still work.
  }
}

/**
 * Some browsers (iOS Safari) only allow speech that was first started from a tap.
 * Call from the "set done" tap: a silent utterance unlocks later cues.
 */
let primed = false;
export function primeVoice() {
  if (primed || !voiceSupported()) return;
  primed = true;
  try {
    window.speechSynthesis.getVoices();
    const utterance = new SpeechSynthesisUtterance(" ");
    utterance.volume = 0;
    utterance.lang = "cs-CZ";
    window.speechSynthesis.speak(utterance);
  } catch {
    primed = false;
  }
}
