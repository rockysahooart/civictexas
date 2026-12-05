import { DataUnavailableError } from "@/lib/db";
import { getImpactIndex } from "@/lib/impact/server";

// The impact index is public legislative data, identical for every visitor. It takes no parameters, so a request
// says nothing about the groups anyone is looking for. Cached at the edge for an hour (Cache-Control).
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getImpactIndex(), {
      headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
    });
  } catch (error) {
    if (error instanceof DataUnavailableError)
      return Response.json({ error: "Legislative data is unavailable" }, { status: 503 });
    throw error;
  }
}
