import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sobre los datos" };

export default function AboutPage() {
  return (
    <article className="space-y-3 text-[14px] leading-relaxed text-ink-2">
      <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Sobre los datos</h1>
      <p>
        Las líneas, paradas, recorridos, horarios, llegadas y posiciones vienen del servicio de transporte urbano del
        Ayuntamiento de Logroño (transporteurbano.logrono.es). Esta app no es oficial.
      </p>
      <p>
        Tu navegador consulta directamente ese servicio, igual que la web oficial, y pide las posiciones como mucho cada 10
        segundos, solo mientras la app está a la vista. Una posición con más de 2 minutos se marca como sin actualizar; con más de 30 minutos
        deja de mostrarse.
      </p>
      <p>
        Entre una lectura y la siguiente, cada autobús avanza en el mapa por su recorrido a la velocidad que llevaba, sin
        pasar de la siguiente parada y como mucho durante 20 segundos. Es una estimación: en las pruebas dejó el autobús
        dibujado a unos 22 m de su posición real, frente a los 34 m de mostrar solo la última lectura. Los autobuses
        parados, sin actualizar o fuera de su recorrido no se mueven.
      </p>
      <p>
        Un punto rojo vino indica una estimación en directo, basada en un autobús localizado. Una hora indica que la llegada
        sale del horario. El signo ≈ marca las estimaciones que el propio servicio considera poco precisas.
      </p>
      <p>Mapa: © colaboradores de OpenStreetMap, teselas de OpenFreeMap.</p>
    </article>
  );
}
