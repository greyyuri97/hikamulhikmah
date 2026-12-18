"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Database, RefreshCw, Stethoscope, Link2, Check } from "lucide-react";
import { copyText } from "@/components/CopyButton";
import { useExitAdmin } from "@/lib/adminClient";
import type { DarsVideo, Note, Podcast } from "@/lib/types";
import { NOTE_SECTIONS } from "@/lib/sections";
import { FEATURES } from "@/lib/features";
import { refreshCache, setupTabs, syncIds } from "@/lib/actions";
import { runExclusive } from "@/lib/adminClient";
import NotesAdmin from "./NotesAdmin";
import DarsGenerator from "./DarsGenerator";
import PodcastAdmin from "./PodcastAdmin";

type Data = { bukhari: Note[]; muslim: Note[]; fawaid: Note[]; videos: DarsVideo[]; podcasts: Podcast[] };
const ALL_TABS = [
  { k: "bukhari", label: "Bukhari" },
  { k: "muslim", label: "Muslim" },
  { k: "fawaid", label: "Fawaid" },
  { k: "dars", label: "Dars Syeikhuna" },
  { k: "podcast", label: "Podcast" },
] as const;
// Dars Syeikhuna tab is hidden while the section is dormant (src/lib/features.ts).
const TABS = ALL_TABS.filter((t) => FEATURES.dars || t.k !== "dars");

export default function AdminDashboard({ data, configured }: { data: Data; configured: boolean }) {
  const [tab, setTab] = useState<(typeof ALL_TABS)[number]["k"]>("bukhari");
  const [msg, setMsg] = useState("");
  const router = useRouter();
  const { exit, leaving } = useExitAdmin();

  // Rows typed directly into the Sheet have no id yet; give them one so they can be edited safely.
  useEffect(() => {
    if (!configured) return;
    // Once per browser session — it reads every tab, so don't repeat it on each refresh.
    try { if (sessionStorage.getItem("hk-ids-synced") === "1") return; sessionStorage.setItem("hk-ids-synced", "1"); } catch {}
    runExclusive(() => syncIds()).then((r) => {
      if (r.ok && Number(r.id) > 0) { setMsg(`✓ ${r.id} rekod dari Sheet diberi ID`); router.refresh(); }
    });
  }, [configured, router]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-serif text-2xl font-semibold">Pusat Kawalan Admin</h1>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <CopyAppLink />
          <button className="btn-ghost border border-line" title="Paksa semua seksyen membaca semula Google Sheet" onClick={async () => {
            const r = await runExclusive(() => refreshCache());
            setMsg(r.ok ? "✓ Cache dimuat semula — data terkini dari Google Sheet" : r.error);
            router.refresh();
          }}>
            <RefreshCw size={14} /> Muat Semula Cache
          </button>
          <button className="btn-ghost border border-line" title="Semak sambungan & pengepala semua tab, buang baris kosong, muat semula cache" onClick={async () => {
            setMsg("Menyemak kesihatan Google Sheet…");
            const r = await runExclusive(() => fetch("/api/cron/health-clean", { cache: "no-store" }).then((x) => x.json()).catch(() => null));
            if (!r) { setMsg("Semakan gagal — tiada sambungan"); return; }
            const trimmed = (r.tabs ?? []).reduce((n: number, t: { blankRowsRemoved: number }) => n + t.blankRowsRemoved, 0);
            const problems = (r.tabs ?? []).filter((t: { ok: boolean }) => !t.ok).map((t: { tab: string; note?: string; duplicateIds: string[] }) => `${t.tab}: ${t.note ?? `ID berganda ${t.duplicateIds.join(", ")}`}`);
            setMsg(r.ok
              ? `✓ Sihat — ${(r.tabs ?? []).map((t: { tab: string; dataRows: number }) => `${t.tab.split("_")[0]} ${t.dataRows}`).join(" · ")}${trimmed ? ` · ${trimmed} baris kosong dibuang` : ""} · cache dimuat semula`
              : `⚠ ${r.error ?? problems.join(" | ")}`);
            router.refresh();
          }}>
            <Stethoscope size={14} /> Semak Kesihatan
          </button>
          <button className="btn-ghost border border-line" onClick={async () => { const r = await setupTabs(); setMsg(r.ok ? `Tab disediakan: ${r.id}` : r.error); router.refresh(); }}>
            <Database size={14} /> Sediakan Tab Sheets
          </button>
          <button className="btn-accent" onClick={exit} disabled={leaving} title="Lihat Paparan Awam">
            <LogOut size={14} /> {leaving ? "Keluar…" : "Keluar Mod Admin"}
          </button>
        </div>
      </div>
      {!configured && <p className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">Google Sheets belum dikonfigurasi. Isi <code>.env.local</code> (lihat README).</p>}
      {msg && <p className="mb-4 rounded-lg bg-accent/10 p-3 text-sm text-accent">{msg}</p>}

      <div className={`mb-5 grid ${FEATURES.dars ? "grid-cols-3" : "grid-cols-2"} gap-1 rounded-xl border border-line bg-surface p-1 sm:flex`} role="tablist">
        {TABS.map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)} role="tab" aria-selected={tab === t.k} className={`min-h-[44px] whitespace-nowrap rounded-lg px-3 py-2 text-sm sm:px-4 ${FEATURES.dars && t.k === "dars" ? "col-span-2" : ""} ${tab === t.k ? "bg-accent font-semibold text-white" : "text-muted hover:text-ink"}`}>{t.label}</button>
        ))}
      </div>

      {(tab === "bukhari" || tab === "muslim" || tab === "fawaid") && (
        <NotesAdmin key={tab} sectionKey={tab} title={NOTE_SECTIONS[tab].title} notes={data[tab]} />
      )}
      {FEATURES.dars && tab === "dars" && <DarsGenerator videos={data.videos} />}
      {tab === "podcast" && <PodcastAdmin podcasts={data.podcasts} />}
    </div>
  );
}

function CopyAppLink() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost border border-line"
      title="Salin pautan awam aplikasi untuk dikongsi"
      aria-live="polite"
      onClick={async () => {
        await copyText(window.location.origin + "/");
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check size={14} /> : <Link2 size={14} />} {copied ? "✓ Pautan Disalin" : "Salin Pautan App"}
    </button>
  );
}
