/**
 * The share card: the "Cruces" texture with a light card on top saying when the next bus comes.
 * Drawn on a canvas in the phone (1080 × 1350, 4:5, the size chat apps and stories crop well).
 */

const W = 1080;
const H = 1350;

/** The Cruces tile, as in components/textures.tsx, scaled ×3 for the image. */
const CRUCES = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 40 40">
<rect width="40" height="40" fill="#22144a"/>
<path d="M10 4.5v11M4.5 10h11" stroke="#C7F34A" stroke-width="3.4" stroke-linecap="round"/>
<path d="M30 24.5v11M24.5 30h11" stroke="#fd0200" stroke-width="3.4" stroke-linecap="round"/>
<rect x="25.5" y="5.5" width="9" height="9" rx="2.2" fill="#0fdcfc"/>
<rect x="5.5" y="25.5" width="9" height="9" rx="2.2" fill="#fd82bb"/>
</svg>`;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export interface ShareCard {
  lineCode: string;
  lineFill: string;
  lineOnFill: string;
  /** "llega en 4 min" or "pasa a las 22:41". */
  headline: string;
  /** "a Pérez Galdós". */
  place: string;
}

export async function drawShareCard(card: ShareCard): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  // Make sure the brand face is ready before drawing text.
  try {
    await document.fonts.load('600 80px "Geist Variable"');
  } catch {
    /* system font then */
  }
  const tile = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(CRUCES)}`);
  ctx.fillStyle = ctx.createPattern(tile, "repeat")!;
  ctx.fillRect(0, 0, W, H);

  // The card.
  const pad = 64;
  const cardH = 420;
  const y0 = H - pad - cardH;
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  roundRect(ctx, pad, y0, W - pad * 2, cardH, 56);
  ctx.fill();

  const brand = '"Geist Variable", -apple-system, Roboto, system-ui, sans-serif';
  // Line badge.
  ctx.font = `700 76px ${brand}`;
  const codeW = Math.max(120, ctx.measureText(card.lineCode).width + 56);
  ctx.fillStyle = card.lineFill;
  roundRect(ctx, pad + 56, y0 + 64, codeW, 112, 24);
  ctx.fill();
  ctx.fillStyle = card.lineOnFill;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(card.lineCode, pad + 56 + codeW / 2, y0 + 122);

  // Headline next to it, may wrap to the line below.
  ctx.textAlign = "left";
  ctx.fillStyle = "#16191c";
  ctx.font = `600 76px ${brand}`;
  ctx.fillText(card.headline, pad + 56 + codeW + 32, y0 + 122, W - pad * 2 - codeW - 56 - 32 - 40);

  ctx.fillStyle = "#4a5157";
  ctx.font = `500 48px ${brand}`;
  ctx.fillText(card.place, pad + 56, y0 + 236, W - pad * 2 - 112);

  // Signature: the mark and the name.
  ctx.strokeStyle = "#2E47E8";
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  const sx = pad + 56;
  const sy = y0 + cardH - 76;
  ctx.beginPath();
  ctx.moveTo(sx, sy + 6);
  ctx.bezierCurveTo(sx + 16, sy - 16, sx + 30, sy + 26, sx + 46, sy + 4);
  ctx.stroke();
  ctx.strokeStyle = "#8db51a";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(sx + 58, sy - 6, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#16191c";
  ctx.font = `600 40px ${brand}`;
  ctx.fillText("logroño bus", sx + 86, sy);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}
