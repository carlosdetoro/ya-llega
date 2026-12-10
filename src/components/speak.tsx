"use client";

import { useEffect, useState } from "react";

/**
 * "Escuchar": reads arrivals aloud with the phone's own voice (Web Speech API, no server, works
 * offline once the page is open). Only ever speaks after a tap; a second tap stops it.
 */

function spanishVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang === "es-ES" && v.localService) ??
    voices.find((v) => v.lang === "es-ES") ??
    voices.find((v) => v.lang.startsWith("es"))
  );
}

export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

export function SpeakButton({ text, label = "Escuchar", className = "" }: { text: () => string; label?: string; className?: string }) {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    setSupported(canSpeak());
    // Voices load late in some browsers; asking once wakes them up.
    if (canSpeak()) window.speechSynthesis.getVoices();
    return () => {
      if (canSpeak()) window.speechSynthesis.cancel();
    };
  }, []);
  if (!supported) return null;

  const toggle = () => {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text());
    u.lang = "es-ES";
    const voice = spanishVoice();
    if (voice) u.voice = voice;
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(u);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={speaking}
      className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[15px] font-semibold ${
        speaking ? "bg-accent text-on-accent" : "bg-accent-soft text-accent"
      } ${className}`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
        {speaking ? (
          <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
        ) : (
          <>
            <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
            <path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>
      {speaking ? "Parar" : label}
    </button>
  );
}

/** Minutes as a person would say them. */
export function spokenMinutes(m: number): string {
  if (m <= 0) return "está llegando";
  if (m === 1) return "en 1 minuto";
  return `en ${m} minutos`;
}

/** "las 8 y 41" style clock for speech (Madrid time). */
export function spokenClock(ms: number): string {
  const parts = new Intl.DateTimeFormat("es-ES", { hour: "numeric", minute: "2-digit", timeZone: "Europe/Madrid" }).formatToParts(
    new Date(ms),
  );
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const h12 = h % 12 || 12;
  const hour = h12 === 1 ? "la una" : `las ${h12}`;
  if (m === 0) return hour + " en punto";
  return `${hour} y ${m}`;
}

/** What a stop's board says, as a couple of spoken sentences (one per line and direction, soonest first). */
export function stopSpeech(
  stopName: string,
  arrivals: { lineId: string; direction: string | null; headsign: string | null; expectedAt: string; kind: string; cancelled: boolean }[],
  codeOf: (lineId: string) => string,
  now: number,
): string {
  const seen = new Set<string>();
  const next = arrivals
    .filter((a) => !a.cancelled && Date.parse(a.expectedAt) >= now - 30_000)
    .sort((a, b) => Date.parse(a.expectedAt) - Date.parse(b.expectedAt))
    .filter((a) => {
      const k = `${a.lineId}|${a.direction}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 4);
  if (next.length === 0) return `En ${stopName} no hay autobuses previstos ahora.`;
  return next
    .map((a, i) => {
      const who = `${i === 0 ? "el" : "El"} ${codeOf(a.lineId)}${a.headsign ? ` hacia ${a.headsign}` : ""}`;
      const ms = Date.parse(a.expectedAt);
      const m = Math.max(0, Math.round((ms - now) / 60_000));
      const arriving = a.kind === "live" && m <= 0;
      const when = a.kind === "live" ? spokenMinutes(m) : `a ${spokenClock(ms)}, según horario`;
      if (i === 0) return `En ${stopName}: ${who} ${arriving ? "está llegando" : `llega ${when}`}.`;
      return `${who}, ${when}.`;
    })
    .join(" ");
}
