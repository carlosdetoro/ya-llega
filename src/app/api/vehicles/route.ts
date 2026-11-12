import { cached, envelope, errorResponse, getNetwork, json, provider } from "@/lib/server";

export const dynamic = "force-dynamic";

/** The official site refreshes positions every 10 s; we never ask more often than that. */
const TTL = 10_000;

export async function GET() {
  try {
    const { value: network } = await getNetwork();
    const { value, stale } = await cached("vehicles", TTL, 60_000, () => provider.vehicles(network));
    return json(envelope(value, stale), 5);
  } catch (err) {
    return errorResponse(err);
  }
}
