"use client";

import { useId } from "react";

/**
 * Textures in the spirit of transit seat fabric, drawn with the line colours. Each is one SVG
 * pattern on a grid, with the same gaps both ways and nothing crossing the tile edge. Approved:
 * Trazo, Cruces, Rombos, Cápsulas. Not used in the app yet.
 */
export type TextureId = "trazo" | "cruces" | "rombos" | "capsulas";

export const TEXTURES: { id: TextureId; name: string; note: string }[] = [
  { id: "trazo", name: "Trazo", note: "La virgulilla de la marca, grande y apretada, filas alternas desplazadas" },
  { id: "cruces", name: "Cruces", note: "Cruces y transbordos, rejilla de 20 px" },
  { id: "rombos", name: "Rombos", note: "Retícula continua sobre azul ruta, con lima y rojo" },
  { id: "capsulas", name: "Cápsulas", note: "Como las insignias de línea, huecos de 4 px" },
];

/** The brand mark (wave and stop) at 1.5×. */
function Mark({ x, y, wave, ring }: { x: number; y: number; wave: string; ring: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(1.5)`}>
      <path d="M2 13c4.5-5.5 8.5 5.5 13 0" fill="none" stroke={wave} strokeWidth="3" strokeLinecap="round" />
      <circle cx="18.5" cy="10" r="2.1" fill="none" stroke={ring} strokeWidth="1.5" />
    </g>
  );
}

function Tile({ id }: { id: TextureId }) {
  switch (id) {
    case "trazo":
      // Big, close marks: one row in blue, the next in red, offset by half. The red row crosses the
      // tile edge, so it is drawn at every neighbouring offset and the seams close up.
      return (
        <>
          <rect width="36" height="32" fill="#16203a" />
          <Mark x={1} y={-1} wave="#2E47E8" ring="#C7F34A" />
          {[
            [18, 15],
            [-18, 15],
            [18, -17],
            [-18, -17],
          ].map(([x, y]) => (
            <Mark key={`${x}${y}`} x={x} y={y} wave="#fd0200" ring="#0fdcfc" />
          ))}
        </>
      );
    case "cruces":
      return (
        <>
          <rect width="40" height="40" fill="#22144a" />
          <path d="M10 4.5v11M4.5 10h11" stroke="#C7F34A" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M30 24.5v11M24.5 30h11" stroke="#fd0200" strokeWidth="3.4" strokeLinecap="round" />
          <rect x="25.5" y="5.5" width="9" height="9" rx="2.2" fill="#0fdcfc" />
          <rect x="5.5" y="25.5" width="9" height="9" rx="2.2" fill="#fd82bb" />
        </>
      );
    case "rombos":
      return (
        <>
          <rect width="30" height="30" fill="#2E47E8" />
          <path d="M15 0L30 15 15 30 0 15z" fill="none" stroke="#16203a" strokeWidth="2.4" />
          <path d="M15 9.5l5.5 5.5-5.5 5.5-5.5-5.5z" fill="#C7F34A" />
          {[0, 30].flatMap((x) => [0, 30].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill="#fd0200" />))}
        </>
      );
    case "capsulas":
      return (
        <>
          <rect width="44" height="20" fill="#1c2023" />
          <rect x="2" y="2" width="18" height="6" rx="3" fill="#0fdcfc" />
          <rect x="24" y="2" width="18" height="6" rx="3" fill="#fd82bb" />
          <rect x="-9" y="12" width="18" height="6" rx="3" fill="#269905" />
          <rect x="13" y="12" width="18" height="6" rx="3" fill="#ffff00" />
          <rect x="35" y="12" width="18" height="6" rx="3" fill="#269905" />
        </>
      );
  }
}

const SIZE: Record<TextureId, [number, number]> = { trazo: [36, 32], cruces: [40, 40], rombos: [30, 30], capsulas: [44, 20] };

/** Fills its box with the texture (absolute, behind the content). */
export function Texture({ id, className = "" }: { id: TextureId; className?: string }) {
  const pid = `tx-${id}-${useId().replace(/:/g, "")}`;
  const [w, h] = SIZE[id];
  return (
    <svg aria-hidden className={className} width="100%" height="100%">
      <defs>
        <pattern id={pid} width={w} height={h} patternUnits="userSpaceOnUse">
          <Tile id={id} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${pid})`} />
    </svg>
  );
}
