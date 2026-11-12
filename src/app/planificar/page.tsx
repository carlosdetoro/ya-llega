import type { Metadata } from "next";
import { Empty } from "@/components/ui";

export const metadata: Metadata = { title: "Planificar ruta" };

export default function PlanPage() {
  return (
    <div>
      <h1 className="mb-3 text-[22px] font-semibold tracking-[-0.02em]">Planificar ruta</h1>
      <Empty title="Todavía no disponible">
        <p>
          Calcular trayectos con transbordos exige un motor de rutas sobre el horario completo, y la API municipal solo
          publica el horario del día línea a línea. Antes de mostrar trayectos queremos que sean correctos.
        </p>
        <p className="mt-2">
          Mientras tanto, el calculador oficial está en{" "}
          <a className="font-medium text-ink underline underline-offset-2" href="https://transporteurbano.logrono.es/" target="_blank" rel="noreferrer">
            transporteurbano.logrono.es
          </a>
          .
        </p>
      </Empty>
    </div>
  );
}
