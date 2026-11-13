"use client";

import { useEffect, useState } from "react";
import { sheet } from "./sheet-store";
import type { BusStop } from "@/lib/domain";
import { useTransit } from "./transit-context";
import { LineBadge } from "./ui";

/** Every line and direction that picks people up at this stop (not where it terminates). */
export function stopServices(stop: BusStop, lineById: ReturnType<typeof useTransit>["lineById"]) {
  const out: { key: string; lineId: string; headsign: string }[] = [];
  // Same order as the badges: day lines by number, then night lines.
  const lines = stop.lineIds
    .map((id) => lineById.get(id))
    .filter((l) => l !== undefined)
    .sort((a, b) => Number(a.isNight) - Number(b.isNight) || a.code.localeCompare(b.code, "es", { numeric: true }));
  for (const line of lines) {
    for (const d of line.directions) {
      const i = d.stopIds.indexOf(stop.id);
      if (i === -1 || i === d.stopIds.length - 1) continue;
      out.push({ key: `${line.id}|${d.id}`, lineId: line.id, headsign: d.headsign });
    }
  }
  return out;
}

const SUGGESTIONS = ["Casa", "Trabajo", "Clase", "Gimnasio"];

/** Name a favourite stop and pick the buses that matter there. */
export function FavouriteEditor({ stop, onDone }: { stop: BusStop; onDone: () => void }) {
  const { lineById, favourites, setFavouriteLabel, setStartStop } = useTransit();
  const [opensHere, setOpensHere] = useState(favourites.startStop === stop.id);
  const current = favourites.labels?.[stop.id] ?? {};
  const [name, setName] = useState(current.name ?? "");
  const [only, setOnly] = useState<string[]>(current.only ?? []);
  const services = stopServices(stop, lineById);
  // The editor needs room: open the sheet fully.
  useEffect(() => {
    sheet.request("full");
  }, []);

  const toggle = (key: string) => setOnly((o) => (o.includes(key) ? o.filter((k) => k !== key) : [...o, key]));
  const save = () => {
    // Choosing every option is the same as choosing none: all buses.
    setFavouriteLabel(stop.id, { name, only: only.length === services.length ? [] : only });
    if (opensHere) setStartStop(stop.id);
    else if (favourites.startStop === stop.id) setStartStop(null);
    onDone();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="list-card mb-4 space-y-4 px-4 py-4"
      aria-label={`Ajustes de la favorita ${stop.name}`}
    >
      <div>
        <label htmlFor="fav-name" className="block text-[13px] font-semibold text-ink-2">
          Nombre <span className="font-normal text-ink-3">(opcional)</span>
        </label>
        <input
          id="fav-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          placeholder={stop.name}
          autoComplete="off"
          className="mt-1.5 h-11 w-full rounded-[14px] bg-white/70 px-3.5 text-[17px] text-ink shadow-[inset_0_0_0_1px_rgb(28_32_35/0.12)] outline-none placeholder:text-ink-3 focus:shadow-[inset_0_0_0_2px_var(--accent)]"
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setName(s)}
              className={`min-h-[34px] rounded-full px-3 text-[13px] font-medium ${
                name === s ? "bg-accent text-on-accent" : "bg-ink/[0.06] text-ink-2"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {services.length > 1 && (
        <fieldset>
          <legend className="text-[13px] font-semibold text-ink-2">
            Qué autobuses te interesan <span className="font-normal text-ink-3">(si no eliges, todos)</span>
          </legend>
          <div className="mt-2 flex flex-col gap-1.5">
            {services.map((s) => {
              const line = lineById.get(s.lineId);
              const on = only.includes(s.key);
              return (
                <label
                  key={s.key}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[14px] px-3 text-[14.5px] ${
                    on ? "bg-accent-soft shadow-[inset_0_0_0_1.5px_var(--accent)]" : "bg-white/50"
                  }`}
                >
                  <input type="checkbox" checked={on} onChange={() => toggle(s.key)} className="sr-only" />
                  {line && <LineBadge line={line} size={12} />}
                  <span className="min-w-0 flex-1 truncate">hacia {s.headsign}</span>
                  <span
                    aria-hidden
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${on ? "bg-accent text-on-accent" : "shadow-[inset_0_0_0_1.5px_var(--rule-strong)]"}`}
                  >
                    {on && (
                      <svg width="12" height="12" viewBox="0 0 24 24">
                        <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-medium">Abrir la app en esta parada</span>
          <span className="block text-[12.5px] leading-snug text-ink-2">
            Con la app en la pantalla de inicio, al abrirla irás directo aquí.
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={opensHere}
          onChange={(e) => setOpensHere(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden
          className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[var(--focus)] ${
            opensHere ? "bg-accent" : "bg-ink/[0.16]"
          }`}
        >
          <span
            className={`absolute top-[3px] h-6 w-6 rounded-full bg-[#fff] shadow-[0_2px_4px_rgb(0_0_0/0.2)] transition-[left] ${
              opensHere ? "left-[23px]" : "left-[3px]"
            }`}
          />
        </span>
      </label>

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className="min-h-[44px] rounded-full px-4 text-[15px] font-medium text-ink-2">
          Cancelar
        </button>
        <button type="submit" className="min-h-[44px] rounded-full bg-accent px-5 text-[15px] font-semibold text-on-accent">
          Guardar
        </button>
      </div>
    </form>
  );
}

/** "Casa" over "Olimpia", or just "Olimpia". */
export function favouriteTitle(stop: BusStop, name?: string) {
  return name ? { title: name, subtitle: stop.name } : { title: stop.name, subtitle: null };
}
