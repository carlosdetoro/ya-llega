import type { Metadata } from "next";
import { Empty } from "@/components/ui";

export const metadata: Metadata = { title: "Avisos del servicio" };

export default function AlertsPage() {
  return (
    <div>
      <h1 className="mb-3 text-[22px] font-semibold tracking-[-0.02em]">Avisos del servicio</h1>
      <Empty title="No hay una fuente de avisos conectada">
        <p>
          El servicio municipal no publica los desvíos y cambios de horario en un formato que podamos leer, así que aquí no
          aparece ninguno. Eso no significa que no los haya.
        </p>
        <p className="mt-2">
          Consulta los avisos en{" "}
          <a className="font-medium text-ink underline underline-offset-2" href="https://transporteurbano.logrono.es/" target="_blank" rel="noreferrer">
            transporteurbano.logrono.es
          </a>
          . Los autobuses en el mapa sí reflejan su recorrido real, también cuando hay desvíos.
        </p>
      </Empty>
    </div>
  );
}
