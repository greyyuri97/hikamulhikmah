"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "";
const CONTENT_REFRESH_MS = 30_000; // after ≥30s away, pull fresh content on return
const PERIODIC_MS = 15 * 60_000;  // while open, re-check the version every 15 minutes

/** True while the user is typing (or has unsaved text in a form) — never reload under them. */
function userIsBusy() {
  const a = document.activeElement as HTMLElement | null;
  if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return true;
  return [...document.querySelectorAll("textarea")].some((t) => (t as HTMLTextAreaElement).value.trim().length > 0);
}

/**
 * Keeps every device (desktop tab, iOS/Android PWA) on the latest content and the latest deployment:
 * - on open and whenever the app comes back to the foreground, ask /api/version which build the
 *   server runs; if it differs from the build this page was loaded with, update the service worker
 *   and reload once (skipped while the user is typing; retried on the next return);
 * - otherwise, if the app was away ≥30s, router.refresh() quietly re-fetches the page data so new
 *   notes/videos appear without a manual hard refresh (client state such as scroll is kept).
 */
export default function AppSync() {
  const router = useRouter();
  const hiddenAt = useRef<number | null>(null);
  const checking = useRef(false);
  const dataSeen = useRef<string | null>(null); // content fingerprint this page is showing

  useEffect(() => {
    if (!BUILD) return;

    const updateServiceWorker = async () => {
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        await reg?.update();
        reg?.waiting?.postMessage("SKIP_WAITING");
      } catch { /* no SW support (e.g. private mode) — reload alone is enough */ }
    };

    const check = async (reason: "open" | "resume" | "interval") => {
      if (checking.current || document.visibilityState !== "visible" || !navigator.onLine) return;
      checking.current = true;
      try {
        const res = await fetch(`/api/version?t=${Date.now()}`, { cache: "no-store" });
        const { version, data } = (await res.json()) as { version?: string; data?: string };
        if (version && version !== "unknown" && version !== BUILD) {
          // A newer deployment is live. Guard against reload loops (e.g. CDN briefly serving old HTML).
          const key = "hk-reloaded-for";
          let already = false;
          try { already = sessionStorage.getItem(key) === version; } catch {}
          if (!already && !userIsBusy()) {
            try { sessionStorage.setItem(key, version); } catch {}
            await updateServiceWorker();
            window.location.reload();
            return;
          }
          // User is typing: leave the page completely alone (no router.refresh either — against a
          // newer deployment Next.js answers a refresh with a full reload, which would lose the
          // draft). We try again on their next return to the app.
          if (!already) return;
        }
        // Same build → pull fresh content only if it actually changed (saves re-downloading the page
        // on every return to the app over mobile data). Unknown stamp → refresh to be safe.
        const changed = !data || data === "unknown" || (dataSeen.current !== null && data !== dataSeen.current);
        if (reason !== "open" && changed) router.refresh();
        if (data && data !== "unknown") dataSeen.current = data;
      } catch {
        if (reason === "resume") router.refresh(); // network hiccup: fall back to a plain refresh
      } finally {
        checking.current = false;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") { hiddenAt.current = Date.now(); return; }
      const away = hiddenAt.current ? Date.now() - hiddenAt.current : 0;
      hiddenAt.current = null;
      if (away >= CONTENT_REFRESH_MS) check("resume");
    };
    // iOS PWAs restored from the back/forward cache fire pageshow, not visibilitychange.
    const onPageShow = (e: PageTransitionEvent) => { if (e.persisted) check("resume"); };
    const onOnline = () => check("resume");

    check("open");
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("online", onOnline);
    const timer = setInterval(() => check("interval"), PERIODIC_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("online", onOnline);
      clearInterval(timer);
    };
  }, [router]);

  return null;
}
