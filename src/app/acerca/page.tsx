import Link from "next/link";
import type { Metadata } from "next";
import { AppIcon, Wordmark } from "@/components/brand";
import { PageBack } from "@/components/ui";

export const metadata: Metadata = { title: "Sobre la app" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-3">{title}</h2>
      {children}
    </section>
  );
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="list-card flex min-h-[48px] items-center justify-between gap-3 px-4 text-[15px] font-medium text-ink hover:bg-white/70"
    >
      {children}
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden className="shrink-0 text-ink-3">
        <path d="M8 16L16 8M9 8h7v7" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    </a>
  );
}

export default function AboutPage() {
  return (
    <article className="space-y-8 pb-4 text-[15px] leading-relaxed text-ink-2">
      <PageBack href="/ajustes">Ajustes</PageBack>
      <header className="flex items-center gap-4 pt-1">
        <AppIcon size={64} />
        <div>
          <p className="flex items-baseline gap-1.5 text-ink">
            <Wordmark size={34} />
            <span className="font-brand text-[34px] font-medium leading-none tracking-[-0.04em] text-ink-3">bus</span>
          </p>
          <h1 className="mt-1.5 text-[14px] text-ink-2">Los autobuses urbanos de Logroño, en directo</h1>
        </div>
      </header>

      <Section title="Sobre esta app">
        <p>
          Una forma rápida y honesta de saber dónde está tu autobús: el mapa con cada autobús en circulación, las 13
          líneas con su recorrido real y las llegadas de cada parada.
        </p>
        <p>
          Es un proyecto personal y no oficial, hecho con los datos públicos del servicio de autobuses del Ayuntamiento de Logroño.
        </p>
        <Link
          href="/sistema"
          className="list-card flex min-h-[48px] items-center justify-between gap-3 px-4 text-[15px] font-medium text-ink hover:bg-white/70"
        >
          Sistema de diseño
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden className="shrink-0 text-ink-3">
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
        </Link>
      </Section>

      <Section title="De dónde salen los datos">
        <p>
          Todo viene del servicio de transporte urbano del Ayuntamiento de Logroño, el mismo que alimenta su web{" "}
          <a href="https://transporteurbano.logrono.es" target="_blank" rel="noopener noreferrer" className="font-medium text-accent">
            transporteurbano.logrono.es
          </a>
          . La app lo consulta directamente desde tu móvil: no hay un servidor propio en medio.
        </p>
        <ul className="list-card text-[14px]">
          {[
            ["Posición de cada autobús", "su GPS, cada 10 segundos"],
            ["Llegadas a cada parada", "cada 15 segundos mientras miras la parada"],
            ["Horarios del día", "una vez al día por línea"],
            ["Líneas, paradas y recorridos", "cada 6 horas, y se guardan para abrir al instante"],
            ["Avisos del servicio (desvíos, cambios)", "cada 15 minutos"],
          ].map(([what, how]) => (
            <li key={what} className="flex items-baseline justify-between gap-3 px-4 py-2.5">
              <span className="text-ink">{what}</span>
              <span className="text-right text-ink-3">{how}</span>
            </li>
          ))}
        </ul>
        <p>
          Sobre esos datos, la app hace tres cosas: descarta posiciones antiguas que el servicio sigue enviando, añade a la
          lista de cada parada el autobús que ve acercarse en el mapa (la lista municipal a veces se lo salta) y corrige los
          minutos con lo que se ha medido sobre el terreno. Cómo de bien acierta está en el{" "}
          <Link href="/red" className="font-medium text-accent">
            estado de la red
          </Link>
          .
        </p>
        <p>
          Los minutos solo salen cuando hay un autobús localizado; si no, la hora del horario. Si el servicio no responde, la
          app lo dice y enseña lo último que recibió. No hay cuentas ni analítica: tu ubicación y tus favoritas se quedan en
          tu móvil.
        </p>
      </Section>

      <Section title="Sobre mí">
        <p>
          Soy Carlos de Toro, diseñador visual y tipográfico. Soy de Logroño, aunque vivo en Londres. Diseño letras, interfaces y sistemas, y esta app la he hecho para mi ciudad.
        </p>
        <div className="space-y-2">
          <Out href="https://carlosdetoro.com">carlosdetoro.com</Out>
          <Out href="https://www.instagram.com/carlosdetoro/">Instagram · @carlosdetoro</Out>
        </div>
      </Section>

      <p className="text-[13px] text-ink-3">Mapa: © colaboradores de OpenStreetMap, teselas de OpenFreeMap.</p>
    </article>
  );
}
