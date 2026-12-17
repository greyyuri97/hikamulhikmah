"use client";
import { useEffect, useState } from "react";

/** True only for a logged-in admin. Normal visitors (no hint cookie) make no request at all. */
export const hasAdminHint = () => typeof document !== "undefined" && /(?:^|;\s*)hk_admin_hint=1/.test(document.cookie);

export function useIsAdmin(): boolean {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    if (!hasAdminHint()) return;
    let alive = true;
    fetch("/api/admin/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => alive && setAdmin(Boolean(d.admin)))
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return admin;
}
