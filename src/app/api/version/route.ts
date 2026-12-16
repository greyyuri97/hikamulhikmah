import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** The deployment this server is running. Clients compare it with the build they loaded. */
export function GET() {
  return NextResponse.json(
    { version: process.env.NEXT_PUBLIC_BUILD_ID ?? "unknown" },
    { headers: { "cache-control": "no-cache, no-store, max-age=0, must-revalidate" } },
  );
}
