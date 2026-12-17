import { NextResponse } from "next/server";
import { getDataStamp } from "@/lib/googleSheets";

export const dynamic = "force-dynamic";

/** Which deployment the server runs + a fingerprint of the current content. */
export async function GET() {
  let data = "unknown";
  try { data = await getDataStamp(); } catch { /* content check is best-effort */ }
  return NextResponse.json(
    { version: process.env.NEXT_PUBLIC_BUILD_ID ?? "unknown", data },
    { headers: { "cache-control": "no-cache, no-store, max-age=0, must-revalidate" } },
  );
}
