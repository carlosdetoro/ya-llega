"use client";

import { useEffect, useRef, useState } from "react";
import { sheet } from "./sheet-store";
import { TrazoMark } from "./brand";
import { requestLocation, useLocation } from "./location-store";
import { settings } from "./settings-store";
import { ShareIcon, useInstall } from "./install-hint";
import { Texture } from "./textures";
import { ClockMark } from "./ui";

/**
 * First visit: short steps inside the sheet, skippable, shown once. The location step is where the
 * permission is asked, with the reason next to it. A last step explains how to put the app on the
 * home screen, unless it is already installed or the browser cannot.
 */
function Dots({ step, total }: { step: number; total: number }) {
  return (
    <span role="img" className="flex gap-1.5" aria-label={`Paso ${step + 1} de ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? "w-5 bg-accent" : "w-1.5 bg-ink/20"}`} />
      ))}
    </span>
  );
}

export function Onboarding() {
  const [step, setStep] = useState(0);
  const geo = useLocation();
  const { kind, install } = useInstall();
  const STEPS = kind ? 4 : 3;
  const box = useRef<HTMLElement>(null);
  // The whole sheet for the introduction, back to mid height when it ends.
  // (After the shell's own "new screen → half" has run.)
  useEffect(() => {
    const t = window.setTimeout(() => sheet.request("full"), 60);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    // Only the panel's own content goes back to the top. scrollIntoView also moved the panel itself,
    // which hid its handle and cut the close button in half.
    const content = box.current?.closest(".overflow-y-auto");
    if (content) content.scrollTop = 0;
  }, [step]);
  const done = () => {
    settings.finishOnboarding();
    // Explained here already: no separate install card afterwards.
    if (kind) settings.hideInstall();
    sheet.request("half");
  };
  const next = () => (step + 1 < STEPS ? setStep(step + 1) : done());

  const primary = "inline-flex min-h-[48px] items-center justify-center rounded-full bg-accent px-6 text-[16px] font-semibold text-on-accent";
  const secondary = "inline-flex min-h-[48px] items-center justify-center rounded-full px-4 text-[15px] font-medium text-ink-2";

  return (
    <section ref={box} aria-label="Introducción" className="list-card mb-6 !overflow-visible px-5 pb-5 pt-0">
      {/* Cover: the Trazo texture, a moment of brand before the explanations. */}
      <div className="-mx-5 mb-3 h-[60px] overflow-hidden short:mb-1 short:h-[26px] rounded-t-[inherit]">
        <Texture id="trazo" />
      </div>
      <div className="flex items-center justify-between">
        <Dots step={step} total={STEPS} />
        <button type="button" onClick={done} className="-mr-2 min-h-[44px] px-2 text-[14px] font-medium text-ink-2">
          Saltar
        </button>
      </div>

      {step === 0 && (
        <div className="mt-1">
          {/* The texture cover already carries the brand: no mark here, so the button stays in view. */}
          <h2 className="brand-title text-[24px] leading-tight">Tu autobús, en directo</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2 short:mt-1 short:leading-snug">
            Cada autobús en el mapa y, en cada parada, cuándo llega. Los tiempos se leen así:
          </p>
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-3">
              <span className="live-chip">
                <span className="brand-title text-[18px] leading-none">3</span>
                <span className="text-[12px] font-medium">min</span>
              </span>
              <span className="text-[14px] text-ink-2">Minutos: autobús localizado ahora mismo</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="tnum min-w-[58px] whitespace-nowrap text-center text-[16px] font-medium text-ink-2">
                <ClockMark size={14} />
                22:41
              </span>
              <span className="text-[14px] text-ink-2">Hora: según el horario, sin autobús localizado</span>
            </div>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="mt-2">
          <svg width="44" height="44" viewBox="0 0 24 24" aria-hidden className="text-accent short:hidden">
            <circle cx="12" cy="12" r="3.6" fill="var(--live)" stroke="var(--ink)" strokeWidth="1.2" />
            <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <h2 className="brand-title mt-3 text-[24px] short:mt-0 leading-tight">¿Te da tiempo?</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2 short:mt-1 short:leading-snug">
            Con tu ubicación, la app abre en la parada que tienes al lado y te dice si llegas andando: «Sal ya», «Vas
            justo»… Solo se usa en tu móvil, mientras la app está abierta.
          </p>
        </div>
      )}

      {step === 2 && (
        <div className="mt-2">
          <svg width="44" height="44" viewBox="0 0 24 24" aria-hidden className="text-accent short:hidden">
            <path
              d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"
              fill="var(--accent-soft)"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
          <h2 className="brand-title mt-3 text-[24px] short:mt-0 leading-tight">Guarda tus paradas</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2 short:mt-1 short:leading-snug">
            Toca la estrella en una parada. Puedes llamarla «Casa» o «Trabajo» y quedarte solo con los autobuses que te
            interesan. Las tendrás en Favoritas y al abrir la app.
          </p>
          <div className="mt-4 flex items-center gap-3 rounded-[var(--radius-m)] bg-ink/[0.04] px-3 py-2.5">
            <span className="glass flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
              <TrazoMark size={24} />
            </span>
            <span className="text-[14px] leading-snug text-ink-2">
              El botón del logo, arriba a la izquierda, son los <span className="font-medium text-ink">ajustes</span>: modo claro u
              oscuro, modos para daltónicos y esta introducción.
            </span>
          </div>
        </div>
      )}

      {step === 3 && kind && (
        <div className="mt-2">
          <svg width="44" height="44" viewBox="0 0 24 24" aria-hidden className="text-accent short:hidden">
            <rect x="6" y="2.5" width="12" height="19" rx="3" fill="var(--accent-soft)" stroke="currentColor" strokeWidth="1.6" />
            <path d="M12 8v6M9 11h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <h2 className="brand-title mt-3 text-[24px] short:mt-0 leading-tight">Tenla en tu pantalla de inicio</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2 short:mt-1 short:leading-snug">
            Así se abre como una app: a pantalla completa, con un toque y con atajos a tu favorita y a la parada más cercana.
          </p>
          {kind === "ios" && (
            <ol className="mt-3 space-y-2 text-[15px] text-ink">
              <li className="flex gap-3">
                <span className="tnum w-5 shrink-0 font-semibold text-accent">1</span>
                <span>
                  Toca <ShareIcon /> <span className="font-medium">Compartir</span> en la barra del navegador
                </span>
              </li>
              <li className="flex gap-3">
                <span className="tnum w-5 shrink-0 font-semibold text-accent">2</span>
                <span>
                  Elige <span className="font-medium">«Añadir a pantalla de inicio»</span> (si no lo ves, desliza la lista hacia arriba)
                </span>
              </li>
              <li className="flex gap-3">
                <span className="tnum w-5 shrink-0 font-semibold text-accent">3</span>
                <span>
                  Toca <span className="font-medium">Añadir</span>
                </span>
              </li>
            </ol>
          )}
        </div>
      )}

      {/* Buttons stick to the bottom of the panel: on small phones the text scrolls, the next step never hides. */}
      <div className="sticky bottom-0 short:-bottom-5 short:md:-bottom-6 z-[1] -mx-5 -mb-5 mt-5 flex flex-wrap short:mt-3 items-center justify-end gap-2 rounded-b-[inherit] bg-paper-raised/90 px-5 pb-4 pt-3 backdrop-blur-md short:bg-paper-raised short:pb-3 short:pt-2">
        {step === 3 && kind === "prompt" ? (
          <>
            <button type="button" onClick={done} className={secondary}>
              Ahora no
            </button>
            <button
              type="button"
              onClick={async () => {
                await install();
                done();
              }}
              className={primary}
            >
              Instalar la app
            </button>
          </>
        ) : step === 1 ? (
          geo.status === "ok" ? (
            <button type="button" onClick={next} className={primary}>
              Ubicación activada · Seguir
            </button>
          ) : (
            <>
              <button type="button" onClick={next} className={secondary}>
                Ahora no
              </button>
              <button
                type="button"
                onClick={() => {
                  requestLocation();
                  next();
                }}
                className={primary}
              >
                Usar mi ubicación
              </button>
            </>
          )
        ) : (
          <button type="button" onClick={next} className={primary}>
            {step + 1 < STEPS ? "Siguiente" : "Empezar"}
          </button>
        )}
      </div>
    </section>
  );
}
