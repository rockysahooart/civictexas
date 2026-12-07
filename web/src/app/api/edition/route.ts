import { DataUnavailableError } from "@/lib/db";
import { getEdition } from "@/lib/impact/server";

// The front page's data: bills that meet the eligibility rule, with their reviewed analysis. Public legislative
// data, identical for every visitor. It takes no parameters, so a request says nothing about what anyone chose.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getEdition(), {
      headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=86400" },
    });
  } catch (error) {
    if (error instanceof DataUnavailableError)
      return Response.json({ error: "Legislative data is unavailable" }, { status: 503 });
    throw error;
  }
}
