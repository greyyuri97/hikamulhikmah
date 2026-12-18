"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import NoteCard from "./NoteCard";
import { useIsAdmin } from "@/lib/useIsAdmin";
import type { Note } from "@/lib/types";

interface Page { items: Note[]; total: number; nextOffset: number | null }
const PAGE = 12; // matches PAGE_SIZE in src/lib/notesQuery.ts

/**
 * Notes section (Bukhari / Muslim / Fawaid).
 * The static page ships only the newest 12 notes; more load as the reader scrolls. Search, month
 * pills and the date range run on the server over ALL notes (debounced, stale requests aborted),
 * so typing never re-scans hundreds of KB on the phone. Deep links (#note_id) to a note that is
 * not on the first page are fetched and shown at the top.
 */
export default function KitabNotesView({
  initial, months, sectionKey, title, arabic, blurb, href,
}: {
  initial: Page; months: { month: string; count: number }[];
  sectionKey: string; title: string; arabic: string; blurb: string; href: string;
}) {
  const admin = useIsAdmin();
  const [items, setItems] = useState<Note[]>(initial.items);
  const [total, setTotal] = useState(initial.total);
  const [next, setNext] = useState<number | null>(initial.nextOffset);
  const [pinned, setPinned] = useState<Note | null>(null);
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [month, setMonth] = useState("Semua");
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState(""); // query the current results belong to (for highlighting)
  const [error, setError] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const filtered = Boolean(q.trim() || from || to || month !== "Semua");

  const url = useCallback(
    (offset: number) => {
      const sp = new URLSearchParams({ section: sectionKey, offset: String(offset) });
      if (q.trim()) sp.set("q", q.trim());
      if (month !== "Semua") sp.set("month", month);
      if (from) sp.set("from", from);
      if (to) sp.set("to", to);
      return `/api/notes?${sp}`;
    },
    [sectionKey, q, month, from, to],
  );

  const load = useCallback(async (offset: number, replace: boolean) => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setLoading(true); setError("");
    try {
      const r = await fetch(url(offset), { signal: c.signal, cache: "no-store" });
      if (!r.ok) throw new Error();
      const page = (await r.json()) as Page;
      if (replace) setApplied(q.trim());
      setItems((prev) => (replace ? page.items : [...prev, ...page.items.filter((n) => !prev.some((p) => p.note_id === n.note_id))]));
      setTotal(page.total);
      setNext(page.nextOffset);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError("Tidak dapat memuatkan nota. Semak sambungan dan cuba lagi.");
    } finally {
      if (ctrl.current === c) setLoading(false);
    }
  }, [url]);

  // Filters/search: debounce typing; pills & dates apply at once. Unfiltered → back to the cached first page.
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return; }
    if (!filtered) { ctrl.current?.abort(); setItems(initial.items); setTotal(initial.total); setNext(initial.nextOffset); setLoading(false); setError(""); setApplied(""); return; }
    setLoading(true); // hide the old count/results at once — not only after the debounce
    const t = setTimeout(() => load(0, true), q.trim() ? 250 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, month, from, to]);

  // Fresh server data after router.refresh() (AppSync / admin edit): replace the first page with
  // the new one but KEEP notes already loaded further down, so a reader deep in the list is not
  // thrown back to the top. (Notes beyond page 1 refresh when they are next loaded.)
  const firstInitial = useRef(true);
  useEffect(() => {
    if (firstInitial.current) { firstInitial.current = false; return; }
    if (filtered) return;
    setItems((prev) => {
      const head = new Set(initial.items.map((n) => n.note_id));
      const tail = prev.slice(PAGE).filter((n) => !head.has(n.note_id));
      return [...initial.items, ...tail];
    });
    setTotal(initial.total);
    setNext((prev) => (prev === null ? null : Math.max(initial.nextOffset ?? 0, prev)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  // Infinite scroll (+ a button as fallback).
  useEffect(() => {
    const el = sentinel.current;
    if (!el || next === null) return;
    const io = new IntersectionObserver((ents) => { if (ents[0].isIntersecting && !loading) load(next, false); }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [next, loading, load]);

  // Deep link to a note that isn't on the first page.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id || !/^[\w-]{1,64}$/.test(id) || initial.items.some((n) => n.note_id === id)) return;
    fetch(`/api/notes?section=${sectionKey}&id=${encodeURIComponent(id)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!d.note) return;
        setPinned(d.note);
        requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const list = pinned && !filtered ? [pinned, ...items.filter((n) => n.note_id !== pinned.note_id)] : items;
  const clear = () => { setQ(""); setFrom(""); setTo(""); setMonth("Semua"); };

  return (
    <div>
      <header className="mb-6">
        <p dir="rtl" className="font-arabic text-2xl text-accent">{arabic}</p>
        <h1 className="font-serif text-2xl font-semibold sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-muted">{blurb} · {initial.total} nota</p>
      </header>
      <div className="no-print sticky top-16 z-20 -mx-4 mb-5 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16} />
            <input className="input pl-9 pr-9" placeholder="Cari kata kunci…" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
            {loading && filtered && <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted" />}
          </div>
          <div className="flex items-center gap-2">
            <input type="date" className="input date-input" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tarikh" />
            <span className="text-muted">–</span>
            <input type="date" className="input date-input" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Hingga tarikh" />
            {filtered && <button className="btn-ghost" onClick={clear} aria-label="Kosongkan"><X size={16} /></button>}
          </div>
        </div>
        {months.length > 1 && (
          <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {[{ month: "Semua", count: initial.total }, ...months].map(({ month: m }) => (
              <button key={m} onClick={() => setMonth(m)} className={`tap shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors ${month === m ? "border-accent bg-accent text-white" : "border-line bg-surface text-muted hover:text-ink"}`}>{m}</button>
            ))}
          </div>
        )}
        {filtered && !loading && !error && <p className="mt-2 text-xs text-muted">{total} nota ditemui</p>}
      </div>

      <div className={`space-y-4 transition-opacity ${loading && filtered && items.length ? "opacity-40" : ""}`} aria-busy={loading}>
        {list.map((n) => (
          <NoteCard key={n.note_id} note={n} sectionKey={sectionKey} sectionTitle={title} href={href} admin={admin} highlight={applied} />
        ))}
        {!loading && !error && list.length === 0 && <p className="card p-10 text-center text-muted">Tiada nota ditemui.</p>}
        {error && (
          <p className="card p-6 text-center text-sm text-muted">{error} <button className="ml-1 font-semibold text-accent" onClick={() => load(filtered ? 0 : items.length, filtered)}>Cuba lagi</button></p>
        )}
        {next !== null && (
          <div ref={sentinel} className="flex justify-center py-4">
            <button className="btn-ghost border border-line" disabled={loading} onClick={() => load(next, false)}>
              {loading ? <><Loader2 size={15} className="animate-spin" /> Memuatkan…</> : `Muat lagi (${total - items.length} lagi)`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
