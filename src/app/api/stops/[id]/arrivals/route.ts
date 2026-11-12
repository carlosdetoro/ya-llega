import { mergeApproachingVehicles } from "@/lib/providers/normalize";
import { cached, envelope, errorResponse, getNetwork, json, provider } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const { value: network } = await getNetwork();
    const [stop, fleet] = await Promise.all([
      cached(`arrivals:${id}`, 15_000, 60_000, () => provider.arrivals(network, id)),
      // Shares the map's 10 s cache: no extra request to the municipal API.
      cached("vehicles", 10_000, 60_000, () => provider.vehicles(network)).catch(() => null),
    ]);
    const now = provider.mode === "demo" ? Date.parse(fleet?.value.fetchedAt ?? "") || Date.now() : Date.now();
    const data = fleet ? mergeApproachingVehicles(stop.value, fleet.value.vehicles, network, now) : stop.value;
    return json(envelope(data, stop.stale), 10);
  } catch (err) {
    return errorResponse(err);
  }
}
