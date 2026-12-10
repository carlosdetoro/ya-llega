import type { LineColour } from "./domain";

type RGB = [number, number, number];

export function parseColour(input: string): RGB {
  const s = input.trim();
  const rgba = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgba) return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])];
  const hex = s.replace("#", "");
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
  }
  return [90, 90, 90];
}

const toHex = ([r, g, b]: RGB) =>
  "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

function luminance([r, g, b]: RGB): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const INK: RGB = [28, 32, 35]; // --ink
const WHITE: RGB = [255, 255, 255];
const PAPER: RGB = [238, 240, 236]; // --paper

/**
 * Keeps the official colour for fills and finds an ink-safe variant for text on the light
 * interface: the official hue is darkened step by step until it reaches 4.5:1 on paper.
 */
export function lineColour(official: string): LineColour {
  const rgb = parseColour(official);
  let onFill = contrast(rgb, WHITE) >= contrast(rgb, INK) ? "#ffffff" : toHex(INK);
  // Badges: when neither white nor ink reaches 4.5:1 on the official colour (the red of 4 and B1),
  // the badge takes a slightly deeper shade of it with white numbers. Routes on the map keep the
  // official colour.
  let fill = rgb;
  if (Math.max(contrast(rgb, WHITE), contrast(rgb, INK)) < 4.5) {
    // 4.6, not 4.5: a hair of margin so the badge never lands on the edge of the threshold.
    for (let i = 0; i < 20 && contrast(fill, WHITE) < 4.6; i++) fill = fill.map((c) => c * 0.94) as RGB;
    onFill = "#ffffff";
  }
  let ink = rgb;
  for (let i = 0; i < 20 && contrast(ink, PAPER) < 4.5; i++) {
    ink = ink.map((c) => c * 0.88) as RGB;
  }
  return { official: toHex(rgb), fill: toHex(fill), onFill, ink: toHex(ink) };
}
