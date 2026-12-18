import { NextResponse } from "next/server";
import { getDataStamp } from "@/lib/googleSheets";

export const dynamic = "force-dynamic";

/**
 * Which deployment the server runs + a fingerprint of the current content.
 * - Browsers, PWAs and mobile carriers: never cached (no-store, max-age=0).
 * - Vercel's own edge may reuse a response for up to 5 s (Vercel-CDN-Cache-Control). With many
 *   open devices polling every minute this collapses thousands of identical checks into a few
 *   function runs; worst case a change is noticed 5 s later.
 */
export async function GET() {
  let data = "unknown";
  try { data = await getDataStamp(); } catch { /* content check is best-effort */ }
  return NextResponse.json(
    { version: process.env.NEXT_PUBLIC_BUILD_ID ?? "unknown", data },
    {
      headers: {
        "cache-control": "no-store, no-cache, max-age=0, must-revalidate",
        "cdn-cache-control": "no-store",
        "vercel-cdn-cache-control": "public, max-age=5",
      },
    },
  );
}
