"use client";

import { useEffect, useRef, useState } from "react";
import type { BusStop } from "@/lib/domain";
import { drawShareCard } from "@/lib/share-image";
import { minutesUntil } from "@/lib/time";
import { useArrivals } from "./arrivals";
import { useTransit } from "./transit-context";

const clock = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });

/**
 * "Compartir" on a stop: an image of the next bus (texture card) plus a text and link, through the
 * phone's share sheet.
 *
 * Safari only opens the share sheet when it is called right inside the tap, with nothing awaited
 * before it. So the image is drawn ahead of time, whenever the next bus or its minutes change, and
 * the tap shares what is ready. Without file sharing it shares the text and link; without a share
 * sheet it copies them.
 */
export function ShareButton({ stop }: { stop: BusStop }) {
  const { lineById, now } = useTransit();
  const res = useArrivals(stop.id);
  const [note, setNote] = useState<string | null>(null);
  const file = useRef<File | null>(null);

  const next = (res.data?.arrivals ?? []).find((a) => Date.parse(a.expectedAt) >= now - 30_000 && !a.cancelled);
  const line = next ? lineById.get(next.lineId) : undefined;
  let headline = "";
  if (next && line) {
    const m = minutesUntil(next.expectedAt, now);
    headline =
      next.kind === "live" ? (m <= 0 ? "está llegando" : `llega en ${m} min`) : `pasa a las ${clock.format(new Date(next.expectedAt))}`;
  }
  const text = line && headline ? `El ${line.code} ${headline} a ${stop.name}` : `Parada ${stop.name} en logroño bus`;

  // Draw the card in advance; redrawn only when what it says changes.
  const key = line && headline ? `${line.code}|${line.colour.fill}|${headline}|${stop.name}` : "";
  useEffect(() => {
    if (!key || !line) {
      file.current = null;
      return;
    }
    let alive = true;
    drawShareCard({ lineCode: line.code, lineFill: line.colour.fill, lineOnFill: line.colour.onFill, headline, place: `a ${stop.name}` })
      .then((blob) => {
        if (alive) file.current = new File([blob], `logrono-bus-${stop.id}.png`, { type: "image/png" });
      })
      .catch(() => {
        if (alive) file.current = null;
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const flash = (msg: string) => {
    setNote(msg);
    setTimeout(() => setNote(null), 2200);
  };

  // No await before navigator.share: it must run inside the tap.
  const share = () => {
    const url = `${location.origin}${location.pathname}?id=${encodeURIComponent(stop.id)}`;
    const f = file.current;
    let p: Promise<void> | null = null;
    try {
      if (f && navigator.canShare?.({ files: [f] })) {
        p = navigator.share({ files: [f], text: `${text}\n${url}` });
      } else if (navigator.share) {
        p = navigator.share({ title: "logroño bus", text, url });
      }
    } catch {
      p = null;
    }
    if (p) {
      p.catch((e: Error) => {
        // Closing the share sheet is not an error.
        if (e?.name === "AbortError") return;
        // Some browsers refuse the image: fall back to the text and link.
        if (f && navigator.share) navigator.share({ title: "logroño bus", text, url }).catch(() => undefined);
        else flash("No se pudo compartir");
      });
      return;
    }
    navigator.clipboard
      ?.writeText(`${text}\n${url}`)
      .then(() => flash("Enlace copiado"))
      .catch(() => flash("No se pudo compartir"));
  };

  return (
    <button
      type="button"
      onClick={share}
      aria-label={note ?? `Compartir la parada ${stop.name}`}
      className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-rule-strong px-3 text-[14px] font-medium text-ink hover:bg-white/60 active:bg-white/60"
    >
      <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {note ?? <span className="sr-only">Compartir</span>}
    </button>
  );
}
