"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import type { SearchGroup } from "@/lib/notesQuery";
import { FEATURES } from "@/lib/features";

/**
 * Home search across all sections. Runs on the server (/api/search): only snippets travel, typing
 * is debounced (250 ms) and outdated requests are cancelled, so it stays instant on phones no
 * matter how large the library grows.
 */
export default function GlobalSearch() {
  const [q, setQ] = useState("");
  const [groups, setGroups] = useState<SearchGroup[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => {
    const term = q.trim();
    ctrl.current?.abort();
    if (term.length < 2) { setGroups(null); setLoading(false); setError(false); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      const c = new AbortController();
      ctrl.current = c;
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: c.signal, cache: "no-store" });
        if (!r.ok) throw new Error();
        setGroups(((await r.json()) as { groups: SearchGroup[] }).groups);
        setError(false);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError(true);
      } finally {
        if (ctrl.current === c) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="relative">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={20} />
        <input
          className="input h-14 rounded-2xl pl-12 pr-10 text-base shadow-sm"
          placeholder={FEATURES.dars ? "Cari dalam semua nota, video, transkrip & podcast…" : "Cari dalam semua nota & podcast…"}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          enterKeyHint="search"
        />
        {loading ? (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted" size={18} />
        ) : q && (
          <button className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" onClick={() => setQ("")} aria-label="Kosongkan"><X size={18} /></button>
        )}
      </div>
      {(groups || error) && q.trim().length >= 2 && (
        <div className="card mt-3 max-h-[60vh] space-y-5 overflow-y-auto p-4">
          {error && <p className="text-center text-sm text-muted">Carian tidak dapat dijalankan — semak sambungan internet.</p>}
          {!error && groups?.length === 0 && !loading && <p className="text-center text-sm text-muted">Tiada hasil untuk “{q}”.</p>}
          {!error && groups?.map((g) => (
            <section key={g.section}>
              <h3 className="mb-2 flex items-baseline justify-between text-xs font-bold uppercase tracking-wider text-accent">
                {g.section}
                {g.total > g.hits.length && <span className="font-normal normal-case text-muted">{g.hits.length} daripada {g.total}</span>}
              </h3>
              <ul className="space-y-1">
                {g.hits.map((it, i) => (
                  <li key={i}>
                    <Link href={it.href} className="block rounded-lg p-2 hover:bg-paper">
                      <p className="flex items-center gap-2 text-sm font-medium">
                        {it.badge && <span className="badge-time">{it.badge}</span>}
                        <span className="line-clamp-1">{it.title}</span>
                      </p>
                      {it.snippet && <p className="mt-0.5 line-clamp-2 text-xs text-muted" dir="auto">{it.snippet}</p>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
