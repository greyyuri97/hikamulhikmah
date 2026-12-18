import { NextResponse } from "next/server";
import { getNoteById, queryNotes } from "@/lib/notesQuery";
import type { NoteKey } from "@/lib/googleSheets";

export const dynamic = "force-dynamic";
const KEYS: NoteKey[] = ["bukhari", "muslim", "fawaid"];
const headers = { "cache-control": "no-store, no-cache, max-age=0, must-revalidate" };

/** GET /api/notes?section=bukhari&offset=12&q=…&month=Nov%202026&from=…&to=…  |  &id=<note_id> */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const key = sp.get("section") as NoteKey;
  if (!KEYS.includes(key)) return NextResponse.json({ error: "section" }, { status: 400, headers });
  try {
    const id = sp.get("id");
    if (id) {
      if (!/^[\w-]{1,64}$/.test(id)) return NextResponse.json({ error: "id" }, { status: 400, headers });
      return NextResponse.json({ note: await getNoteById(key, id) }, { headers });
    }
    const page = await queryNotes(key, {
      q: (sp.get("q") ?? "").slice(0, 200),
      month: sp.get("month") ?? "",
      from: sp.get("from") ?? "",
      to: sp.get("to") ?? "",
      offset: Number(sp.get("offset") ?? 0) || 0,
    });
    return NextResponse.json(page, { headers });
  } catch {
    return NextResponse.json({ error: "Kandungan tidak dapat dimuatkan" }, { status: 503, headers });
  }
}
