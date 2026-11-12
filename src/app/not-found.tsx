import type { Metadata } from "next";
import Link from "next/link";
import { Empty } from "@/components/ui";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NotFound() {
  return (
    <Empty title="Esta página no existe">
      <p>
        Puede que el enlace esté mal escrito o que la parada o línea haya cambiado.{" "}
        <Link href="/" className="font-medium text-ink underline underline-offset-2">
          Volver al mapa
        </Link>
      </p>
    </Empty>
  );
}
