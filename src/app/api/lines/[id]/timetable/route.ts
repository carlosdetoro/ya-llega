import { cached, envelope, errorResponse, getNetwork, json, provider } from "@/lib/server";
import { serviceDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const { value: network } = await getNetwork();
    // One request per line and service day.
    const { value, stale } = await cached(`timetable:${id}:${serviceDate()}`, 6 * 3_600_000, 0, () =>
      provider.timetable(network, id),
    );
    return json(envelope(value, stale), 1800);
  } catch (err) {
    return errorResponse(err);
  }
}
