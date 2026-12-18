/**
 * Feature switches.
 *
 * Dars Syeikhuna (YouTube lectures + bilingual transcripts) is DORMANT: its routes, components,
 * Sheet helpers and Google Sheet tabs are all kept, but nothing links to it and its routes 404.
 * Re-enable — either:
 *   • Vercel → Settings → Environment Variables: NEXT_PUBLIC_FEATURE_DARS = 1, then Redeploy; or
 *   • change the fallback below to `true` and push.
 * See BLUEPRINT_DARS_SYEIKHUNA.md.
 */
export const FEATURES = {
  dars: process.env.NEXT_PUBLIC_FEATURE_DARS === "1",
} as const;
