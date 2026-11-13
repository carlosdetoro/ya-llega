"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { AppIcon, TRAZO, TrazoLoader, TrazoMark, Wordmark } from "@/components/brand";
import { useTransit } from "@/components/transit-context";
import { Texture, TEXTURES } from "@/components/textures";
import { LineBadge, StatusPill } from "@/components/ui";

/**
 * The design system, drawn with the app's own tokens and components: it cannot drift from the
 * code. Colours read their live values, so the page is right in light and dark mode.
 */

const COLOURS: { token: string; name: string; use: string; onDark?: boolean }[] = [
  { token: "--accent", name: "Azul ruta", use: "Selección, enlaces, pestaña activa", onDark: true },
  { token: "--live", name: "Directo", use: "Solo lo que va en directo" },
  { token: "--accent-soft", name: "Bruma", use: "Fondos del acento" },
  { token: "--ink", name: "Tinta", use: "Texto principal", onDark: true },
  { token: "--ink-2", name: "Tinta 2", use: "Secundario", onDark: true },
  { token: "--ink-3", name: "Tinta 3", use: "Etiquetas", onDark: true },
  { token: "--paper", name: "Papel", use: "Fondo" },
  { token: "--surface", name: "Superficie", use: "Opaco" },
  { token: "--rule", name: "Línea", use: "Separadores" },
  { token: "--amber", name: "Ámbar", use: "Sin actualizar, sin conexión", onDark: true },
];

function useToken(token: string): string {
  const [v, setV] = useState("");
  useEffect(() => {
    const read = () => setV(getComputedStyle(document.documentElement).getPropertyValue(token).trim());
    read();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", read);
    return () => mq.removeEventListener("change", read);
  }, [token]);
  return v;
}

function Swatch({ token, name, use }: { token: string; name: string; use: string }) {
  const value = useToken(token);
  return (
    <div>
      <div className="h-20 rounded-[22px] shadow-[inset_0_0_0_1px_rgb(128_128_128/0.18)]" style={{ background: `var(${token})` }} />
      <p className="mt-2 text-[14px] font-semibold">{name}</p>
      <p className="tnum text-[12px] uppercase text-ink-3">{value || token}</p>
      <p className="mt-0.5 text-[12.5px] leading-snug text-ink-2">{use}</p>
    </div>
  );
}

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 border-t border-rule py-10">
      <h2 className="brand-title text-[28px] leading-tight">{title}</h2>
      {intro && <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-ink-2">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

const NAV = [
  ["principios", "Principios"],
  ["marca", "Marca"],
  ["color", "Color"],
  ["tipografia", "Tipografía"],
  ["cristal", "Cristal"],
  ["texturas", "Texturas"],
  ["componentes", "Componentes"],
  ["estados", "Estados"],
] as const;

export default function DesignSystemPage() {
  const { network } = useTransit();
  const lines = network
    ? [...network.lines].sort(
        (a, b) => Number(a.isNight) - Number(b.isNight) || a.code.localeCompare(b.code, "es", { numeric: true }),
      )
    : [];

  return (
    <div className="min-h-full">
      {/* Hero in the brand: route blue, white route, lime bus */}
      <header className="relative overflow-hidden bg-[#2e47e8] px-5 pb-12 pt-[calc(env(safe-area-inset-top)+20px)] text-[#fff] md:px-10">
        <svg viewBox="0 0 400 200" aria-hidden className="pointer-events-none absolute -right-16 bottom-0 w-[520px] opacity-[0.14]">
          <path d={TRAZO} transform="scale(4) translate(-10 -10)" fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" />
        </svg>
        <div className="relative mx-auto max-w-[980px]">
          <Link href="/ajustes" className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-medium text-[#fff]/85">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
              <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
            Volver a la app
          </Link>
          <div className="mt-8 flex items-center gap-4">
            <span className="grid h-16 w-16 place-items-center rounded-[18px] bg-[#fff]">
              <TrazoMark size={44} />
            </span>
            <span className="text-[#fff]">
              <Wordmark size={44} />
            </span>
          </div>
          <h1 className="brand-title mt-6 text-[44px] leading-[1.02] md:text-[64px]">Sistema de diseño</h1>
          <p className="mt-3 max-w-[52ch] text-[16px] leading-relaxed text-[#fff]/85">
            Marca, color, letra, cristal y componentes de Logroño Bus. Todo lo que ves aquí está hecho con el código de la
            app, así que siempre está al día, también en modo oscuro.
          </p>
          <nav aria-label="Secciones" className="mt-6 flex flex-wrap gap-2">
            {NAV.map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                className="inline-flex min-h-[40px] items-center rounded-full bg-[#fff]/15 px-4 text-[14px] font-medium text-[#fff] backdrop-blur hover:bg-[#fff]/25"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[980px] px-5 md:px-10">
        <Section id="principios" title="Principios">
          <div className="grid gap-3 md:grid-cols-2">
            {[
              ["El mapa manda", "Todo flota sobre él en cristal. Nada lo tapa entero."],
              ["Honestidad con los datos", "Directo, horario y sin actualizar se distinguen por forma, texto y color. Nunca se finge una posición."],
              ["La marca, en los momentos grandes", "Titulares, minutos y logotipo en Geist. El texto corrido, en la letra del sistema."],
              ["Todo se cierra", "Las fichas vuelven al mapa; explorar se oculta y vuelve tocando una pestaña."],
            ].map(([t, d]) => (
              <div key={t} className="list-card px-5 py-4">
                <p className="brand-title text-[18px]">{t}</p>
                <p className="mt-1 text-[14.5px] leading-relaxed text-ink-2">{d}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section
          id="marca"
          title="Marca: Trazo"
          intro="La virgulilla de la ñ dibujada como un recorrido, con el autobús, el punto lima, en la punta."
        >
          <div className="grid gap-6 md:grid-cols-[auto_1fr]">
            <div className="flex items-end gap-5">
              <AppIcon size={112} />
              <AppIcon size={60} />
              <AppIcon size={32} />
            </div>
            <div className="flex flex-wrap items-center gap-8">
              <span className="flex items-baseline gap-2">
                <Wordmark size={48} />
                <span className="font-brand text-[48px] font-medium leading-none tracking-[-0.04em] text-ink-3">bus</span>
              </span>
              <TrazoMark size={64} />
              <TrazoLoader size={64} />
            </div>
          </div>
          <ul className="mt-6 grid gap-1.5 text-[14px] text-ink-2 md:grid-cols-2">
            <li>✓ Icono: trazo blanco sobre azul ruta.</li>
            <li>✓ Símbolo sobre claro: azul, punto lima con borde de tinta.</li>
            <li>✕ No estirar el trazo ni cambiar el color del punto.</li>
            <li>✕ No escribir el logotipo en mayúsculas.</li>
          </ul>
        </Section>

        <Section id="color" title="Color" intro="Valores en vivo: cambian con el modo claro u oscuro del móvil.">
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-5">
            {COLOURS.map((c) => (
              <Swatch key={c.token} {...c} />
            ))}
          </div>
          {lines.length > 0 && (
            <>
              <h3 className="brand-title mt-10 text-[18px]">Líneas (colores oficiales de la API)</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {lines.map((l) => (
                  <LineBadge key={l.id} line={l} size={17} />
                ))}
              </div>
              <p className="mt-2 text-[13px] text-ink-3">Las búho, en cápsula con anillo: la forma las distingue, no solo el color.</p>
            </>
          )}
        </Section>

        <Section id="tipografia" title="Tipografía" intro="Geist para la marca y los titulares; San Francisco en Apple y Roboto en el resto para todo lo demás.">
          <div className="space-y-5">
            {[
              ["Ficha de parada · 30 px", "text-[30px] brand-title", "Olimpia"],
              ["Pantalla · 28 px", "text-[28px] brand-title", "Líneas"],
              ["Ficha de línea · 24 px", "text-[24px] brand-title", "El Campillo – Villamediana"],
              ["Minutos · 20 px", "text-[20px] brand-title tnum", "3 min"],
              ["Sección · 17 px", "text-[17px] brand-title", "Líneas en el mapa"],
              ["Fila · 16 px, sistema", "text-[16px] font-medium", "Palacio de Congresos"],
              ["Secundario · 13–14 px", "text-[14px] text-ink-2", "Cada 10 min, último a las 22:30"],
              ["Leyenda · 12 px", "text-[12px] text-ink-3", "Actualizado hace 2 s"],
            ].map(([label, cls, sample]) => (
              <div key={label} className="grid items-baseline gap-1 border-b border-rule pb-4 md:grid-cols-[220px_1fr]">
                <span className="text-[13px] text-ink-3">{label}</span>
                <span className={cls}>{sample}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section id="cristal" title="Cristal" intro="Dos grosores: «glass» para los controles sobre el mapa y «glass-strong» para la hoja.">
          <div
            className="relative overflow-hidden rounded-[28px] p-6"
            style={{
              background:
                "repeating-linear-gradient(115deg, #fd0200 0 14px, transparent 14px 40px), repeating-linear-gradient(25deg, #2e47e8 0 10px, transparent 10px 46px), repeating-linear-gradient(70deg, #c7f34a 0 8px, transparent 8px 52px), var(--paper)",
            }}
          >
            <div className="flex flex-wrap items-start gap-4">
              <div className="glass flex h-[50px] items-center rounded-full px-5 text-[17px] text-ink-2">Parada o línea</div>
              <div className="glass grid h-[50px] w-[50px] place-items-center rounded-full">
                <TrazoMark size={30} />
              </div>
            </div>
            <div className="glass-strong mt-5 max-w-[360px] rounded-[34px] p-5">
              <p className="brand-title text-[22px]">Olimpia</p>
              <p className="mt-1 text-[14px] text-ink-2">La hoja: velo más denso, para leer.</p>
            </div>
          </div>
        </Section>

        <Section
          id="texturas"
          title="Texturas"
          intro="Inspiradas en el sistema de telas de los asientos del metro de Londres: tramas pequeñas, densas y de muchos colores que dan identidad a la red y resisten el uso. Aquí con los colores de las líneas de Logroño y motivos propios de la app (la virgulilla, los cruces, las insignias), cada uno sobre una rejilla con los mismos huecos en las dos direcciones. Aprobadas; todavía sin uso en la app."
        >
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <figure>
              <div
                className="aspect-square overflow-hidden rounded-[20px]"
                style={{
                  background:
                    "repeating-linear-gradient(115deg, #fd0200 0 14px, transparent 14px 40px), repeating-linear-gradient(25deg, #2e47e8 0 10px, transparent 10px 46px), repeating-linear-gradient(70deg, #c7f34a 0 8px, transparent 8px 52px), var(--paper)",
                }}
              />
              <figcaption className="mt-2 text-[14px]">
                <span className="font-medium text-ink">Cruce de líneas</span>
                <span className="block text-[13px] text-ink-3">La de la muestra del cristal: tres franjas cruzadas</span>
              </figcaption>
            </figure>
            {TEXTURES.map((t) => (
              <figure key={t.id}>
                <div className="aspect-square overflow-hidden rounded-[20px]">
                  <Texture id={t.id} />
                </div>
                <figcaption className="mt-2 text-[14px]">
                  <span className="font-medium text-ink">{t.name}</span>
                  <span className="block text-[13px] text-ink-3">{t.note}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </Section>

        <Section id="componentes" title="Componentes">
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <p className="mb-2 text-[13px] text-ink-3">Llegadas</p>
              <ul className="list-card">
                {lines.slice(0, 3).map((l, i) => (
                  <li key={l.id} className="flex min-h-[56px] items-center gap-3 px-3.5 py-2.5">
                    <LineBadge line={l} size={15} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-medium">{l.directions[0]?.headsign}</span>
                      {i === 0 && <span className="block text-[12.5px] font-semibold text-accent">Sal ya</span>}
                      {i === 1 && <span className="block text-[12.5px] font-semibold text-amber">Último: 22:53</span>}
                    </span>
                    {i < 2 ? (
                      <span className="live-chip">
                        <span className="brand-title text-[20px] leading-none">{i === 0 ? 3 : 9}</span>
                        <span className="text-[12px] font-medium">min</span>
                      </span>
                    ) : (
                      <span className="tnum text-[16px] font-medium text-ink-2">22:41</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-5">
              <div>
                <p className="mb-2 text-[13px] text-ink-3">Botones</p>
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex min-h-[44px] items-center rounded-full bg-accent px-5 text-[15px] font-semibold text-on-accent">Guardar</span>
                  <span className="inline-flex min-h-[44px] items-center rounded-full px-4 text-[15px] font-medium text-ink-2">Cancelar</span>
                  <span className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-accent-soft px-3 text-[13px] font-semibold text-accent">
                    ★ Casa <span className="font-normal opacity-80">· Editar</span>
                  </span>
                </div>
              </div>
              <div>
                <p className="mb-2 text-[13px] text-ink-3">Pestañas</p>
                <div className="glass grid h-[62px] grid-cols-4 gap-1 rounded-full p-1 text-[11px]">
                  {["Mapa", "Líneas", "Paradas", "Favoritas"].map((t, i) => (
                    <span
                      key={t}
                      className={`grid place-items-center rounded-full ${i === 0 ? "bg-white/60 font-semibold text-accent" : "font-medium"}`}
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[13px] text-ink-3">Cerrar</p>
                <div className="flex items-center gap-3">
                  <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-ink/[0.08] text-ink-2">
                    <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden>
                      <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                    </svg>
                  </span>
                  <span className="text-[13px] text-ink-2">Las fichas vuelven al mapa; el panel de explorar se oculta y vuelve tocando cualquier pestaña.</span>
                </div>
              </div>
            </div>
          </div>
        </Section>

        <Section id="estados" title="Estados de los datos" intro="Forma, texto y color a la vez: nunca solo color.">
          <div className="flex flex-wrap items-center gap-3">
            <StatusPill state="live" />
            <StatusPill state="scheduled" />
            <StatusPill state="stale" />
            <StatusPill state="unavailable" />
            <span className="inline-flex items-center gap-2 rounded-full bg-amber px-3.5 py-1.5 text-[13px] font-semibold text-on-amber">
              Sin conexión · el móvil no está conectado
            </span>
          </div>
        </Section>

        <footer className="border-t border-rule py-10 text-[14px] text-ink-2">
          <p>
            El documento completo, con tokens y registro de cambios, está en{" "}
            <a
              className="font-medium text-accent underline underline-offset-2"
              href="https://gitlab.com/carlosdetoro/logrobus/-/blob/main/DESIGN.md"
              target="_blank"
              rel="noopener noreferrer"
            >
              DESIGN.md
            </a>
            .
          </p>
        </footer>
      </main>
    </div>
  );
}
