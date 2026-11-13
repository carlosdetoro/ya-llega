import type { Network } from "./domain";
import { lineColour } from "./colour";

/**
 * Colour-blind modes. The official line colours stay the default; each mode swaps in a palette
 * found by search (scripts in the /daltonismo/ page notes) so every line stays apart for that kind
 * of colour vision, as simulated with Machado, Oliveira and Fernandes (2009), while moving each
 * colour as little as possible from the official one. Patterns and numbers on the map stay on in
 * every mode: colour is never the only cue (WCAG 1.4.1).
 */
export type CvdMode = "off" | "deutan" | "protan" | "tritan";

export const CVD_MODES: { id: Exclude<CvdMode, "off">; n: number; title: string; who: string }[] = [
  { id: "deutan", n: 1, title: "Modo 1 · rojo y verde (deuteranopía)", who: "El más frecuente: cerca de 6 de cada 100 hombres" },
  { id: "protan", n: 2, title: "Modo 2 · rojo y verde (protanopía)", who: "Los rojos se ven oscuros: 2 de cada 100 hombres" },
  { id: "tritan", n: 3, title: "Modo 3 · azul y amarillo (tritanopía)", who: "Poco frecuente: menos de 1 de cada 10.000 personas" },
];

/** Line colour per mode, by line code. Minimum separation (ΔE76 under simulation): 22.5, 22.6, 22.9. */
export const CVD_PALETTES: Record<Exclude<CvdMode, "off">, Record<string, string>> = {
  deutan: {
    "B3": "#52cc00",
    "11": "#ffe07d",
    "1": "#269905",
    "2": "#ffff00",
    "3": "#c100fb",
    "4": "#8a0f0f",
    "B1": "#8a0f0f",
    "5": "#f075b3",
    "6": "#924c48",
    "7": "#ddaa88",
    "9": "#0002fd",
    "B2": "#0002fd",
    "10": "#0fdcfc",
  },
  protan: {
    "B3": "#00cc00",
    "11": "#ffe07d",
    "1": "#1f9900",
    "2": "#ffff00",
    "3": "#c233ff",
    "4": "#fd0200",
    "B1": "#fd0200",
    "5": "#f075b3",
    "6": "#924c48",
    "7": "#bababa",
    "9": "#0002fd",
    "B2": "#0002fd",
    "10": "#0fdcfc",
  },
  tritan: {
    "B3": "#01ff01",
    "11": "#f0cb75",
    "1": "#269905",
    "2": "#ffff00",
    "3": "#c100fb",
    "4": "#fd0200",
    "B1": "#fd0200",
    "5": "#fd82bb",
    "6": "#924c48",
    "7": "#bababa",
    "9": "#0002fd",
    "B2": "#0002fd",
    "10": "#19bde6",
  },
};

/** Machado et al. 2009, severity 1.0 (dichromacy), applied to linear RGB. */
const MATRICES: Record<Exclude<CvdMode, "off">, number[][]> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

const toLinear = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const toSrgb = (v: number) => {
  const c = Math.min(1, Math.max(0, v));
  return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
};

/** How a colour looks with this kind of colour blindness (for the explanation page). */
export function simulate(hex: string, mode: Exclude<CvdMode, "off">): string {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(toLinear);
  const m = MATRICES[mode];
  const out = m.map((row) => toSrgb(row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]));
  return `#${out.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/** The network with each line in its colour for this mode. */
export function recolour(network: Network, mode: CvdMode): Network {
  if (mode === "off") return network;
  const palette = CVD_PALETTES[mode];
  return {
    ...network,
    lines: network.lines.map((l) => (palette[l.code] ? { ...l, colour: lineColour(palette[l.code]) } : l)),
  };
}
