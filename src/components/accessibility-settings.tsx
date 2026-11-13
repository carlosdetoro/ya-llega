"use client";

import { useRouter } from "next/navigation";
import { settings, useSettings } from "./settings-store";

/** Colour-blind mode and a way to see the introduction again. */
export function AccessibilitySettings() {
  const { colourBlind } = useSettings();
  const router = useRouter();
  return (
    <div className="space-y-2">
      <button
        type="button"
        role="switch"
        aria-checked={colourBlind}
        onClick={() => settings.setColourBlind(!colourBlind)}
        className="list-card flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left"
      >
        <span>
          <span className="block text-[15px] font-medium text-ink">Modo daltónicos</span>
          <span className="block text-[13px] leading-snug text-ink-3">
            Cada línea con su trazo y su número en el mapa, sin depender del color
          </span>
        </span>
        <span
          aria-hidden
          className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors ${colourBlind ? "bg-accent" : "bg-ink-3/30"}`}
        >
          <span
            className={`absolute top-[3px] h-6 w-6 rounded-full bg-[#fff] shadow transition-[left] ${colourBlind ? "left-[23px]" : "left-[3px]"}`}
          />
        </span>
      </button>
      <button
        type="button"
        onClick={() => {
          settings.replayOnboarding();
          router.push("/");
        }}
        className="list-card flex min-h-[48px] w-full items-center px-4 text-left text-[15px] font-medium text-ink"
      >
        Ver la introducción otra vez
      </button>
    </div>
  );
}
