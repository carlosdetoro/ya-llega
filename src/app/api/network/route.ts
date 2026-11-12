import { envelope, errorResponse, getNetwork, json } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { value, stale } = await getNetwork();
    // Lines and stops change a few times a year: let the phone keep them for 10 minutes too.
    return json(envelope(value, stale), 3600, 600);
  } catch (err) {
    return errorResponse(err);
  }
}
