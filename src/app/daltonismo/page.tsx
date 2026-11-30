"use client";

import Link from "next/link";
import { useTransit } from "@/components/transit-context";
import { PageBack } from "@/components/ui";
import { settings, useSettings } from "@/components/settings-store";
import { CVD_MODES, CVD_PALETTES, simulate, type CvdMode } from "@/lib/cvd";

/**
 * How the colour-blind modes work and why: types and how common they are, what the official
 * colours look like for each, how the palettes were found, and the rule that colour is never
 * the only cue. Figures computed with scripts in the project (see docs/NOTAS-TECNICAS.md, "Daltonismo").
 */

const CODES = ["1", "2", "3", "4", "5", "6", "7", "9", "10", "11", "B3"];

/** Pairs that look alike with the official colours (ΔE76 under 20 when simulated), measured. */
const CONFUSED: Record<Exclude<CvdMode, "off">, string[]> = {
  deutan: ["1 y 4 (verde y rojo)", "5 y 7 (rosa y gris)", "B3 y 2 (verde lima y amarillo)"],
  protan: ["B3 y 2 (verde lima y amarillo)", "3 y 9 (morado y azul)"],
  tritan: ["11 y 2 (crema y amarillo)", "B3 y 10 (verde lima y cian)"],
};
const MIN_DE: Record<Exclude<CvdMode, "off">, [number, number]> = {
  deutan: [4, 22.5],
  protan: [8.3, 22.6],
  tritan: [13.7, 22.9],
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="brand-title text-[20px] leading-tight text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Strip({ colours, label }: { colours: string[]; label: string }) {
  return (
    <div>
      <p className="mb-1 text-[12px] text-ink-3">{label}</p>
      <div className="flex gap-1">
        {colours.map((c, i) => (
          <span key={i} className="tnum flex h-8 flex-1 items-center justify-center rounded-[6px] text-[11px] font-semibold text-[#1c2023]/70 ring-1 ring-inset ring-black/10" style={{ background: c }}>
            {CODES[i]}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function ColourBlindPage() {
  const { network } = useTransit();
  const { cvd } = useSettings();
  const official = new Map((network?.lines ?? []).map((l) => [l.code, l.colour.official]));
  // The page shows real line colours only once the network is in; until then, neutral grey.
  const off = CODES.map((c) => official.get(c) ?? "#cccccc");

  return (
    <article className="space-y-8 pb-4 text-[15px] leading-relaxed text-ink-2">
      <header>
        <PageBack href="/ajustes">Ajustes</PageBack>
        <h1 className="brand-title text-[28px] leading-tight text-ink">Daltonismo</h1>
        <p className="mt-2">
          Las 13 líneas de Logroño se distinguen por color. Para mucha gente, varios de esos colores se ven iguales. Así
          funcionan los modos para daltónicos y por qué son como son.
        </p>
      </header>

      <Section title="A quién afecta">
        <p>
          Cerca de <span className="font-medium text-ink">8 de cada 100 hombres y 1 de cada 200 mujeres</span> confunden
          el rojo y el verde. Casi siempre es hereditario y casi nunca total: lo más habitual es ver ciertos colores más
          apagados o parecidos entre sí.
        </p>
        <ul className="list-card text-[14px]">
          {[
            ["Deuteranomalía y deuteranopía", "verde débil o ausente", "≈ 6 % de los hombres"],
            ["Protanomalía y protanopía", "rojo débil o ausente; los rojos se ven oscuros", "≈ 2 % de los hombres"],
            ["Tritanomalía y tritanopía", "azul y amarillo", "muy poco frecuente"],
          ].map(([name, what, n]) => (
            <li key={name} className="px-4 py-2.5">
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-ink">{name}</span>
                <span className="tnum shrink-0 text-ink-3">{n}</span>
              </span>
              <span className="block text-[13px] text-ink-3">{what}</span>
            </li>
          ))}
        </ul>
        <p className="text-[13px] text-ink-3">
          Cifras de Colour Blind Awareness (deuteranomalía 5 %, protanopía, protanomalía y deuteranopía 1 % cada una, en
          hombres).
        </p>
      </Section>

      <Section title="Cómo se comprobó">
        <p>
          Cada color se pasó por el modelo de Machado, Oliveira y Fernandes (2009), el que usan la mayoría de simuladores:
          una transformación que reproduce cómo responde el ojo cuando falta o falla un tipo de cono. Después se midió la
          diferencia entre cada par de líneas (ΔE, en el espacio CIELAB). Por debajo de 20, dos colores pequeños sobre un
          mapa se confunden con facilidad.
        </p>
        <p>Con los colores oficiales, para cada tipo:</p>
        <div className="space-y-4">
          {CVD_MODES.map((m) => (
            <div key={m.id} className="list-card space-y-2 px-4 py-3">
              <p className="font-medium text-ink">{m.title}</p>
              <Strip colours={off} label="Como los ve la mayoría" />
              <Strip colours={off.map((c) => simulate(c, m.id))} label="Simulación" />
              <p className="text-[13px] text-ink-3">Se confunden: {CONFUSED[m.id].join(", ")}.</p>
            </div>
          ))}
        </div>
        <p className="text-[13px] text-ink-3">
          Aparte, la 4 y la B1 comparten el mismo rojo, y la 9 y la B2 el mismo azul. Es así en el servicio: los búhos se
          distinguen por su anillo y su letra B.
        </p>
      </Section>

      <Section title="Lo que hacen los modos">
        <p>
          <span className="font-medium text-ink">Primero, no depender solo del color</span>, como pide la norma de
          accesibilidad web (WCAG 1.4.1). En cualquiera de los tres modos, cada línea se dibuja con su propio trazo (continuo,
          discontinuo, de puntos…), un poco más gruesa, y con su número sobre el recorrido. Las insignias llevan un borde.
        </p>
        <p>
          <span className="font-medium text-ink">Después, una paleta para cada tipo.</span> Un programa probó miles de
          combinaciones y se quedó con la que separa todas las líneas al menos 20 puntos para ese tipo de visión (y para la
          visión común), cambiando lo mínimo el color oficial de cada una. Por eso hay tres modos y no uno: lo que separa
          bien los colores para un tipo no sirve para otro.
        </p>
        <div className="space-y-4">
          {CVD_MODES.map((m) => {
            const pal = CODES.map((c) => CVD_PALETTES[m.id][c]);
            return (
              <div key={m.id} className="list-card space-y-2 px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium text-ink">{m.title}</p>
                  <button
                    type="button"
                    onClick={() => settings.setCvd(cvd === m.id ? "off" : m.id)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[13px] font-medium ${cvd === m.id ? "bg-accent text-on-accent" : "border border-rule-strong text-ink"}`}
                  >
                    {cvd === m.id ? "Activado" : "Probar"}
                  </button>
                </div>
                <Strip colours={pal} label="Paleta del modo" />
                <Strip colours={pal.map((c) => simulate(c, m.id))} label="Simulación" />
                <p className="text-[13px] text-ink-3">
                  Diferencia mínima entre dos líneas: de <span className="tnum">{MIN_DE[m.id][0]}</span> con los colores oficiales a{" "}
                  <span className="tnum font-medium text-ink">{MIN_DE[m.id][1]}</span>.
                </p>
              </div>
            );
          })}
        </div>
      </Section>

      <Section title="Límites">
        <p>
          Una simulación es una aproximación: cada persona ve distinto, y la mayoría de daltónicos no lo es del todo. Por eso
          hay que elegir el modo probando, no por diagnóstico, y por eso los trazos y los números están siempre. Si ningún
          modo te sirve, escríbeme y lo ajusto.
        </p>
        <p>
          <Link href="/ajustes" className="font-medium text-accent">
            Elegir modo en Ajustes
          </Link>
        </p>
      </Section>
    </article>
  );
}
