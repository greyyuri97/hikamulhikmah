import "server-only";
import { getIndexedNotes, getPodcasts, getTranscripts, getVideos, type NoteKey } from "./googleSheets";
import { NOTE_SECTIONS } from "./sections";
import { FEATURES } from "./features";
import type { Note } from "./types";
import { dateValue, formatDateMs, normalize } from "./utils";

export const PAGE_SIZE = 12;

export interface NotesQuery { q?: string; month?: string; from?: string; to?: string; offset?: number; limit?: number }
export interface NotesPage { items: Note[]; total: number; nextOffset: number | null }

const strip = ({ note_id, date, content, image_url, source_url }: Note): Note => ({ note_id, date, content, image_url, source_url });

/** Filter + page a note section on the server (search covers ALL notes, only one page is sent). */
export async function queryNotes(key: NoteKey, q: NotesQuery = {}): Promise<NotesPage> {
  const { notes, norm, monthOf } = await getIndexedNotes(key);
  const nq = normalize((q.q ?? "").trim());
  const f = q.from ? dateValue(q.from) : -Infinity;
  const t = q.to ? dateValue(q.to) : Infinity;
  const month = q.month && q.month !== "Semua" ? q.month : "";
  const hits: number[] = [];
  for (let i = 0; i < notes.length; i++) {
    if (month && monthOf[i] !== month) continue;
    if (q.from || q.to) { const d = dateValue(notes[i].date); if (d < f || d > t) continue; }
    if (nq && !norm[i].includes(nq)) continue;
    hits.push(i);
  }
  const offset = Math.max(0, Math.floor(q.offset ?? 0));
  const limit = Math.min(50, Math.max(1, Math.floor(q.limit ?? PAGE_SIZE)));
  const page = hits.slice(offset, offset + limit).map((i) => strip(notes[i]));
  return { items: page, total: hits.length, nextOffset: offset + limit < hits.length ? offset + limit : null };
}

export async function getNoteById(key: NoteKey, id: string): Promise<Note | null> {
  const { notes } = await getIndexedNotes(key);
  const n = notes.find((x) => x.note_id === id);
  return n ? strip(n) : null;
}

/** Month pills for a section: newest first, with counts. */
export async function noteMonths(key: NoteKey): Promise<{ month: string; count: number }[]> {
  const { monthOf } = await getIndexedNotes(key);
  const counts = new Map<string, number>();
  for (const m of monthOf) if (m) counts.set(m, (counts.get(m) ?? 0) + 1);
  return [...counts.entries()].map(([month, count]) => ({ month, count })); // monthOf is already newest-first
}

/* ----------------------------------- Global search (Home) ----------------------------------- */

export interface SearchHit { title: string; snippet: string; href: string; badge?: string }
export interface SearchGroup { section: string; total: number; hits: SearchHit[] }

function snippet(text: string, nq: string, normText?: string) {
  const n = normText ?? normalize(text);
  const i = n.indexOf(nq);
  if (i < 0) return text.slice(0, 140);
  const s = Math.max(0, i - 60);
  return (s > 0 ? "…" : "") + text.slice(s, i + nq.length + 90) + "…";
}

const PER_GROUP = 6;

export async function globalSearch(raw: string): Promise<SearchGroup[]> {
  const nq = normalize(raw.trim());
  if (nq.length < 2) return [];
  const groups: SearchGroup[] = [];

  for (const key of ["bukhari", "muslim", "fawaid"] as NoteKey[]) {
    const s = NOTE_SECTIONS[key];
    const { notes, norm } = await getIndexedNotes(key);
    const hits: SearchHit[] = [];
    let total = 0;
    for (let i = 0; i < notes.length; i++) {
      if (!norm[i].includes(nq)) continue;
      total++;
      if (hits.length < PER_GROUP) {
        const n = notes[i];
        hits.push({ title: `Tarikh: ${formatDateMs(n.date)}`, snippet: snippet(n.content, nq), href: `${s.href}#${n.note_id}` });
      }
    }
    if (total) groups.push({ section: s.title, total, hits });
  }

  // Dars Syeikhuna is dormant: its videos/transcripts are not searched or shown (FEATURES.dars).
  const [videos, transcripts, podcasts] = await Promise.all([
    FEATURES.dars ? getVideos() : Promise.resolve([]),
    FEATURES.dars ? getTranscripts() : Promise.resolve([]),
    getPodcasts(),
  ]);
  const vmap = new Map(videos.map((v) => [v.video_id, v]));
  const push = (section: string, list: SearchHit[], total: number) => { if (total) groups.push({ section, total, hits: list.slice(0, PER_GROUP) }); };

  const vh = videos.filter((v) => normalize(`${v.title_malay} ${v.title_arabic} ${v.series_name} ${v.category}`).includes(nq));
  push("Dars Syeikhuna — Video", vh.map((v) => ({ title: v.title_malay, snippet: [v.title_arabic, v.series_name].filter(Boolean).join(" · "), href: `/dars-syeikhuna/watch/${v.video_id}` })), vh.length);

  const th = transcripts.filter((t) => normalize(`${t.malay_translation} ${t.arabic_text}`).includes(nq));
  push("Dars Syeikhuna — Transkrip", th.slice(0, PER_GROUP).map((t) => ({
    title: vmap.get(t.video_id)?.title_malay ?? "Transkrip",
    snippet: snippet(`${t.malay_translation} ${t.arabic_text}`, nq),
    href: `/dars-syeikhuna/watch/${t.video_id}?t=${t.time_seconds}`,
    badge: t.time_display,
  })), th.length);

  const ph = podcasts.filter((p) => normalize(p.title).includes(nq));
  push("Podcast Hikmah", ph.map((p) => ({ title: p.title, snippet: "", href: `https://www.youtube.com/watch?v=${p.youtube_id}` })), ph.length);

  return groups;
}
