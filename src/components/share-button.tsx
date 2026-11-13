"use client";

import { useState } from "react";
import type { BusStop } from "@/lib/domain";
import { drawShareCard } from "@/lib/share-image";
import { minutesUntil } from "@/lib/time";
import { useArrivals } from "./arrivals";
import { useTransit } from "./transit-context";

/**
 * "Compartir" on a stop: an image of the next bus (texture card) plus a text and link, through the
 * phone's share sheet. Without file sharing it shares the text and link; without a share sheet it
 * copies them.
 */
export function ShareButton({ stop }: { stop: BusStop }) {
  const { lineById, now } = useTransit();
  const res = useArrivals(stop.id);
  const [note, setNote] = useState<string | null>(null);

  const next = (res.data?.arrivals ?? []).find((a) => Date.parse(a.expectedAt) >= now - 30_000 && !a.cancelled);
  const line = next ? lineById.get(next.lineId) : undefined;

  const share = async () => {
    const url = `${location.origin}${location.pathname}?id=${encodeURIComponent(stop.id)}`;
    let headline = "";
    let text = `Parada ${stop.name} en logroño bus`;
    if (next && line) {
      const m = minutesUntil(next.expectedAt, now);
      const clock = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
      headline =
        next.kind === "live" ? (m <= 0 ? "está llegando" : `llega en ${m} min`) : `pasa a las ${clock.format(new Date(next.expectedAt))}`;
      text = `El ${line.code} ${headline} a ${stop.name}`;
    }
    try {
      const files: File[] = [];
      if (line && headline) {
        const blob = await drawShareCard({
          lineCode: line.code,
          lineFill: line.colour.fill,
          lineOnFill: line.colour.onFill,
          headline,
          place: `a ${stop.name}`,
        });
        files.push(new File([blob], `logrono-bus-${stop.id}.png`, { type: "image/png" }));
      }
      if (files.length && navigator.canShare?.({ files })) {
        await navigator.share({ files, text: `${text}\n${url}` });
      } else if (navigator.share) {
        await navigator.share({ text, url });
      } else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setNote("Copiado");
        setTimeout(() => setNote(null), 2000);
      }
    } catch (e) {
      // Closing the share sheet is not an error.
      if ((e as Error)?.name !== "AbortError") {
        setNote("No se pudo compartir");
        setTimeout(() => setNote(null), 2500);
      }
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      aria-label={note ?? `Compartir la parada ${stop.name}`}
      className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-rule-strong px-3 text-[14px] font-medium text-ink hover:bg-white/60 active:bg-white/60"
    >
      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {note ?? <span className="sr-only">Compartir</span>}
    </button>
  );
}
