"use client";

import { useEffect, useState } from "react";
import { settings, useSettings } from "./settings-store";

/** Chrome's install event; not in the DOM typings. */
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Kind = "ios" | "prompt" | null;

function standalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS(): boolean {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac with touch.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function ShareIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden className="mx-0.5 inline -translate-y-px text-accent">
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Once, after the introduction: how to put the app on the home screen. On iPhone there is no
 * install button, so it explains the Share menu; where the browser offers its own prompt
 * (Android, desktop Chrome) it is one button. Never shown inside the installed app.
 */
/** How this browser installs the app: "ios" (Share menu), "prompt" (a button) or null (installed or unsupported). */
export function useInstall(): { kind: Kind; install: () => Promise<void> } {
  const [kind, setKind] = useState<Kind>(null);
  const [evt, setEvt] = useState<InstallEvent | null>(null);

  useEffect(() => {
    if (standalone()) return;
    if (isIOS()) {
      setKind("ios");
      return;
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
      setKind("prompt");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const install = async () => {
    if (!evt) return;
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    if (outcome === "accepted") {
      settings.hideInstall();
      setKind(null);
    }
  };
  return { kind, install };
}

export function InstallHint() {
  const { onboarded, installHidden } = useSettings();
  const { kind, install } = useInstall();

  if (!onboarded || installHidden || !kind) return null;

  return (
    <div className="list-card mb-3 flex items-start gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium text-ink">Tenla a mano en tu pantalla de inicio</p>
        {kind === "ios" ? (
          <p className="mt-0.5 text-[13px] leading-snug text-ink-2">
            Toca <ShareIcon /> Compartir y después «Añadir a pantalla de inicio». Se abre a pantalla completa y con atajos.
          </p>
        ) : (
          <button
            type="button"
            onClick={install}
            className="mt-2 h-9 rounded-full bg-accent px-4 text-[14px] font-medium text-on-accent"
          >
            Instalar la app
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label="No volver a mostrar"
        onClick={settings.hideInstall}
        className="-mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-3"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
