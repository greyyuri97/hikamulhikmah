import { NextResponse } from "next/server";
import { globalSearch } from "@/lib/notesQuery";

export const dynamic = "force-dynamic";

/** GET /api/search?q=… — grouped top hits with snippets (only snippets travel, never full texts). */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 200);
  try {
    return NextResponse.json({ groups: await globalSearch(q) }, { headers: { "cache-control": "no-store, no-cache, max-age=0, must-revalidate" } });
  } catch {
    return NextResponse.json({ error: "Carian tidak dapat dijalankan" }, { status: 503, headers: { "cache-control": "no-store, no-cache, max-age=0, must-revalidate" } });
  }
}
