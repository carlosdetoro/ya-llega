/**
 * Where to top up the bus card: the shops the service lists (estancos, quioscos, Correos…). The
 * list covers the whole region (120 points, 67 in Logroño on 27 Nov 2026); the town is the last
 * part of each address.
 */
export interface RechargePoint {
  id: string;
  name: string;
  type: string;
  address: string;
  town: string;
  lat: number;
  lon: number;
}

const TYPE_FIX: Record<string, string> = {
  Chucherias: "Chucherías",
  Panaderia: "Panadería",
  Peluqueria: "Peluquería",
  Loterias: "Loterías",
  Kiosko: "Quiosco",
};

export function normaliseRecharge(payload: unknown): RechargePoint[] {
  const list = (payload as { result?: { rechargePoints?: unknown[] } })?.result?.rechargePoints;
  if (!Array.isArray(list)) return [];
  const out: RechargePoint[] = [];
  for (const raw of list) {
    const p = raw as Record<string, unknown>;
    const lat = Number(p.lat);
    const lon = Number(p.lng);
    const address = typeof p.address === "string" ? p.address.trim() : "";
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !address) continue;
    const parts = address.split(",");
    const type = typeof p.type === "string" ? p.type.trim() : "";
    out.push({
      id: String(p.id),
      name: typeof p.name === "string" ? p.name.trim() : "",
      type: TYPE_FIX[type] ?? type,
      address: parts.slice(0, -1).join(",").trim() || address,
      town: parts.length > 1 ? parts[parts.length - 1].trim() : "",
      lat,
      lon,
    });
  }
  return out;
}

export function inLogrono(p: RechargePoint): boolean {
  return p.town.toLowerCase().startsWith("logro");
}
