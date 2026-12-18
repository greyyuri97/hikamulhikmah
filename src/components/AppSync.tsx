"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "";
const POLL_MS = 60_000;      // while the app is visible, check once a minute
const MIN_GAP_MS = 10_000;   // never check more often than this (focus + visibility fire together)

/** True while the user is typing (or has unsaved text in a form) — never reload under them. */
function userIsBusy() {
  const a = document.activeElement as HTMLElement | null;
  if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return true;
  return [...document.querySelectorAll("textarea")].some((t) => (t as HTMLTextAreaElement).value.trim().length > 0);
}

/**
 * Keeps every device (desktop tab, iOS/Android PWA) on the latest content and code.
 *
 * Asks /api/version (no-store) on open, whenever the app comes back to the foreground or gets
 * focus, when the connection returns, and every 60 s while visible. The reply carries:
 * - `version` — the deployed build. Different from this page's build → update the service worker
 *   and reload once (not while the user is typing; then it waits for the next check).
 * - `data` — a fingerprint of all content, changed by every admin write. Different from the
 *   fingerprint this page was rendered with → router.refresh(): new notes/podcasts appear in place,
 *   without a reload and without losing scroll position.
 */
export default function AppSync({ dataStamp }: { dataStamp?: string }) {
  const router = useRouter();
  const checking = useRef(false);
  const lastCheck = useRef(0);
  const dataSeen = useRef<string | null>(dataStamp && dataStamp !== "unknown" ? dataStamp : null);

  // After a refresh the layout re-renders with the new stamp: adopt it as the baseline.
  useEffect(() => {
    if (dataStamp && dataStamp !== "unknown") dataSeen.current = dataStamp;
  }, [dataStamp]);

  useEffect(() => {
    if (!BUILD) return;

    const updateServiceWorker = async () => {
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        await reg?.update();
        reg?.waiting?.postMessage("SKIP_WAITING");
      } catch { /* no SW support (e.g. private mode) — reload alone is enough */ }
    };

    const check = async (force = false) => {
      if (checking.current || document.visibilityState !== "visible" || !navigator.onLine) return;
      if (!force && Date.now() - lastCheck.current < MIN_GAP_MS) return;
      checking.current = true;
      lastCheck.current = Date.now();
      try {
        const res = await fetch(`/api/version?t=${Date.now()}`, { cache: "no-store" });
        const { version, data } = (await res.json()) as { version?: string; data?: string };

        // 1) New code deployed → one clean reload.
        if (version && version !== "unknown" && version !== BUILD) {
          const key = "hk-reloaded-for";
          let already = false;
          try { already = sessionStorage.getItem(key) === version; } catch {}
          if (!already) {
            if (userIsBusy()) return; // leave the page alone (a refresh would hard-reload too); retry next check
            try { sessionStorage.setItem(key, version); } catch {}
            await updateServiceWorker();
            window.location.reload();
            return;
          }
        }

        // 2) New content → refresh in place.
        if (data && data !== "unknown") {
          if (dataSeen.current !== null && data !== dataSeen.current) router.refresh();
          dataSeen.current = data;
        }
      } catch {
        /* offline or server busy: try again on the next trigger */
      } finally {
        checking.current = false;
      }
    };

    const onVisible = () => { if (document.visibilityState === "visible") check(); };
    const onPageShow = (e: PageTransitionEvent) => { if (e.persisted) check(true); }; // iOS back-forward cache
    const onOnline = () => check(true);

    check(true);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("online", onOnline);
    const timer = setInterval(() => check(), POLL_MS); // check() itself skips hidden tabs
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("online", onOnline);
      clearInterval(timer);
    };
  }, [router]);

  return null;
}
