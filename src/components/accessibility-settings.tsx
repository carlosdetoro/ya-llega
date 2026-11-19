"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransit } from "./transit-context";
import { settings, useSettings, type Theme } from "./settings-store";
import { CVD_MODES, CVD_PALETTES, type CvdMode } from "@/lib/cvd";

const THEMES: { id: Theme; label: string }[] = [
  { id: "auto", label: "Automático" },
  { id: "light", label: "Claro" },
  { id: "dark", label: "Oscuro" },
];

/** A row of the line colours a mode uses, so each option previews itself. */
function Swatches({ mode }: { mode: CvdMode }) {
  const { network } = useTransit();
  const codes = ["1", "2", "3", "4", "5", "6", "7", "9", "10", "11", "B3"];
  const official = new Map((network?.lines ?? []).map((l) => [l.code, l.colour.official]));
  return (
    <span className="mt-1.5 flex gap-1" aria-hidden>
      {codes.map((c) => (
        <span
          key={c}
          className="h-3.5 w-3.5 rounded-[4px] ring-1 ring-inset ring-black/10"
          style={{ background: mode === "off" ? official.get(c) ?? "#ccc" : CVD_PALETTES[mode][c] }}
        />
      ))}
    </span>
  );
}

function Option({ mode, title, who }: { mode: CvdMode; title: string; who: string }) {
  const { cvd } = useSettings();
  const on = cvd === mode;
  return (
    <div>
      <button
        type="button"
        role="radio"
        aria-checked={on}
        onClick={() => settings.setCvd(mode)}
        className="flex min-h-[60px] w-full items-start gap-3 px-4 py-3 text-left"
      >
        <span
          aria-hidden
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-accent" : "border-ink-3/50"}`}
        >
          {on && <span className="h-2.5 w-2.5 rounded-full bg-accent" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-snug text-ink">{title}</span>
          <span className="block text-[13px] leading-snug text-ink-3">{who}</span>
          <Swatches mode={mode} />
        </span>
      </button>
    </div>
  );
}

/** Theme, colour-blind modes and the introduction: everything behind the logo button. */
export function AccessibilitySettings() {
  const { theme } = useSettings();
  const router = useRouter();
  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h2 className="px-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-3">Apariencia</h2>
        <div role="radiogroup" aria-label="Tema" className="list-card grid grid-cols-3 gap-1 p-1">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={theme === t.id}
              onClick={() => settings.setTheme(t.id)}
              className={`min-h-[44px] rounded-[calc(var(--radius-m)-4px)] text-[14px] font-medium ${
                theme === t.id ? "bg-accent text-on-accent" : "text-ink-2"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="px-1 text-[13px] text-ink-3">Automático sigue el modo claro u oscuro de tu móvil.</p>
      </section>

      <section className="space-y-2">
        <h2 className="px-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-3">Daltonismo</h2>
        <p className="px-1 text-[14px] leading-relaxed text-ink-2">
          Elige el modo con el que mejor distingas las líneas. Los tres añaden un trazo distinto a cada línea y su número sobre
          el recorrido.
        </p>
        <div role="radiogroup" aria-label="Modo daltónicos" className="list-card">
          <Option mode="off" title="Colores oficiales" who="Los de los autobuses de Logroño" />
          {CVD_MODES.map((m) => (
            <Option key={m.id} mode={m.id} title={m.title} who={m.who} />
          ))}
        </div>
        <Link href="/daltonismo" className="flex min-h-[44px] items-center px-1 text-[14px] font-medium text-accent">
          Cómo funcionan los modos
        </Link>
      </section>

      <section className="space-y-2">
        <h2 className="px-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-3">Más</h2>
        <div className="list-card">
          <button
            type="button"
            onClick={() => {
              settings.replayOnboarding();
              router.push("/");
            }}
            className="flex min-h-[48px] w-full items-center px-4 text-left text-[15px] font-medium text-ink"
          >
            Ver la introducción otra vez
          </button>
          <Link href="/acerca" className="flex min-h-[48px] items-center border-t border-rule px-4 text-[15px] font-medium text-ink">
            Sobre la app
          </Link>
          <Link href="/sistema" className="flex min-h-[48px] items-center border-t border-rule px-4 text-[15px] font-medium text-ink">
            Sistema de diseño
          </Link>
        </div>
      </section>
    </div>
  );
}
