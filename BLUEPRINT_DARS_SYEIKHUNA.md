# Blueprint Dars Syeikhuna

**Status: dormant (hidden).** All code, routes and Google Sheet tabs are kept. Nothing links to the
section, its routes return 404 and its data is not read, searched or shown, until it is switched
back on.

Dars Syeikhuna is the YouTube lecture section: each lecture is a YouTube video with a bilingual
(Arabic / Malay) transcript, timestamped line by line, which students can search, read and click
to jump the video to that moment.

---

## 1. Re-enable in one step

Everything is controlled by one switch, `FEATURES.dars` in `src/lib/features.ts`, which reads the
environment variable `NEXT_PUBLIC_FEATURE_DARS`.

**Option A: no code change (recommended).** In Vercel: Settings → Environment Variables → add
`NEXT_PUBLIC_FEATURE_DARS` = `1` (Production), then Deployments → Redeploy. Or with the Vercel CLI:

```bash
vercel env add NEXT_PUBLIC_FEATURE_DARS production
```

(enter `1` when asked), then redeploy. `NEXT_PUBLIC_` values are baked in at build time, so a
redeploy is required.

**Option B: in code.** In `src/lib/features.ts` change
`dars: process.env.NEXT_PUBLIC_FEATURE_DARS === "1"` to `dars: true`, then commit and push.

**Local preview:** `NEXT_PUBLIC_FEATURE_DARS=1 npm run dev`

What switching it on restores, with no other edits:

| Place | When off | When on |
|---|---|---|
| PC top nav and mobile bottom nav | 4 sections (5 bottom tabs incl. Utama) | "Dars" link added (6 bottom tabs) |
| Home `/` | 4 section cards, no Dars count | Dars card + count; subtitle mentions dars video |
| Home global search (`/api/search`) | notes + podcasts only | also "Dars Syeikhuna — Video" and "— Transkrip" groups |
| `/admin` | tabs Bukhari, Muslim, Fawaid, Podcast | + "Dars Syeikhuna" tab (generator) |
| `/dars-syeikhuna`, `/dars-syeikhuna/watch/[video_id]` | 404 | live |
| Sambung Pengajian card / Simpanan Saya drawer | saved Dars items hidden (still stored) | shown again |

### Before re-enabling: recommended work (perf audit "Phase 3")

These were left for when lectures exist. Do them before adding many lectures:

1. **Server-side transcript search.** `src/app/dars-syeikhuna/page.tsx` currently sends every
   transcript line of every lecture to the browser (`DarsDirectory` filters on the client). Move
   it to an API (like `/api/notes`), so the page only ships the lecture list.
2. **Lighter watch page.** `WatchView` renders each transcript row twice (a mobile and a desktop
   layout). Use one responsive layout plus `content-visibility: auto` for long transcripts.
3. **Tap-to-load player.** Show the YouTube thumbnail until the user taps play, then load the
   IFrame API (saves a large script download on every watch-page open).
4. **Admin generator.** Debounce transcript parsing (about 300 ms) and preview only the first 50
   rows plus counts, so pasting a 1-hour transcript (about 1,000 lines) doesn't lag.
5. **Cache headroom.** Transcripts are stored in their own compressed cache entry
   (`Dars_Transcripts`). Watch the "near the 2 MB data-cache limit" log in `googleSheets.ts`
   (`pack()`). If one tab nears it, split transcripts per video.

---

## 2. Routes

| Route | File | What it does |
|---|---|---|
| `/dars-syeikhuna` | `src/app/dars-syeikhuna/page.tsx` | Directory: reads `getVideos()` + `getTranscripts()`, renders `DarsDirectory`. ISR (`revalidate = 600`). |
| `/dars-syeikhuna/watch/[video_id]` | `src/app/dars-syeikhuna/watch/[video_id]/page.tsx` | Watch page: one video + its transcript rows, `?t=<seconds>` starts at that moment. Unknown id → 404. |

Both begin with `if (!FEATURES.dars) notFound();`. That line is the only gate.

## 3. Components

| File | Role |
|---|---|
| `src/components/DarsDirectory.tsx` | Lecture list. Search over titles + transcript text (top 30 transcript hits shown as `[MM:SS]` badges linking to `/watch/<id>?t=<s>`). Filters: type (Semua / Bersiri / Satu Tajuk) and category. "Bersiri" lectures are grouped into collapsible cards per `series_name`, sorted by `episode`. |
| `src/components/WatchView.tsx` | Sticky YouTube player + bilingual transcript (see §5). |
| `src/components/admin/DarsGenerator.tsx` | Admin tab: create / edit / delete lectures and their transcripts (see §6). |
| `src/lib/transcriptParser.ts` | Raw text / SRT → transcript rows (see §7). |
| `src/lib/features.ts` | The on/off switch. |

Shared pieces it relies on: `BookmarkButton`, `CopyButton`, `Highlighted` (in `NoteCard.tsx`),
`saveLastViewed` (`src/lib/progress.ts`, feeds Sambung Pengajian), `extractYoutubeId` /
`formatTime` / `toSeconds` / `isArabic` (`src/lib/utils.ts`), `/api/oembed` (YouTube title lookup).

## 4. Google Sheet tabs (kept, untouched)

Headers are defined in `src/lib/sections.ts` (`SHEETS.videos`, `SHEETS.transcripts`) and created by
`npm run setup-sheets` / the admin "Sediakan Tab Sheets" button. The daily health check
(`/api/cron/health-clean`) keeps verifying both tabs while dormant.

### `Dars_Videos`: one row per lecture

| Column | Example | Notes |
|---|---|---|
| `video_id` | `vid_mx1abc2d3` | App-generated unique id (primary key) |
| `youtube_id` | `aqz-KE-bpKQ` | 11-char YouTube id; rows with an invalid id are skipped |
| `title_malay` | `Syarah Hadis Niat` | Required |
| `title_arabic` | `شرح حديث النية` | Optional |
| `type` | `Bersiri` / `Satu Tajuk` | Anything else is treated as `Satu Tajuk` |
| `series_name` | `Syarah Arbain Nawawi` | Only for `Bersiri` |
| `episode` | `1` | Only for `Bersiri`, 1–9999 |
| `category` | `Hadis` | Suggestions: Fiqh, Akidah, Tafsir, Hadis, Tasawuf, Sirah, Bahasa Arab, Umum (`VIDEO_CATEGORIES`) |

### `Dars_Transcripts`: one row per timestamped line

| Column | Example | Notes |
|---|---|---|
| `video_id` | `vid_mx1abc2d3` | Links to `Dars_Videos.video_id` (not unique; many rows per video) |
| `time_seconds` | `85` | Integer seconds; blank or invalid → 0 |
| `time_display` | `01:25` | `MM:SS` or `H:MM:SS`; rebuilt from seconds if blank |
| `arabic_text` | `إنما الأعمال بالنيات` | Optional per row |
| `malay_translation` | `Sesungguhnya setiap amalan…` | Optional per row; rows with neither text are skipped |

Data access: `getVideos()`, `getTranscripts(videoId?)` in `src/lib/googleSheets.ts` (cached per tab,
tags `dars-videos` / `dars-transcripts`). Writes go through `publishVideo`, `deleteRecord("videos")`
and `deleteTranscriptsFor` in `src/lib/actions.ts` / `googleSheets.ts`. Admin writes revalidate `/`,
`/dars-syeikhuna` and the watch pages (`PATHS_FOR` in `googleSheets.ts`).

## 5. Watch page: YouTube IFrame click-to-seek (`WatchView.tsx`)

- **Player:** `loadYT()` injects `https://www.youtube.com/iframe_api` once and resolves on
  `onYouTubeIframeAPIReady`. Player options: `{ start: ?t, rel: 0, modestbranding: 1, playsinline: 1, autoplay: ?t ? 1 : 0 }`.
  The player sits in a sticky container capped at ~45% of the screen height on tablet/desktop
  (`.player-cap` in `globals.css`).
- **Click-to-seek:** only the `[MM:SS]` badge is a button. `seek(s)` calls `player.seekTo(s, true)`
  then `playVideo()`, and scrolls the page to the top so the player is visible. Transcript text
  stays freely selectable.
- **Follow-along highlight:** every 800 ms the current time is read (`getCurrentTime()`) and the
  last row with `time_seconds ≤ t + 0.5` is highlighted.
- **Deep link:** `?t=<seconds>` starts the video there and scrolls to the matching row.
- **Resume:** progress is saved for Sambung Pengajian on open and every 10 s of playback.
- **View modes:** Dwi-Bahasa (Malay left / Arabic right on desktop; stacked on mobile), Arab
  Sahaja, Melayu Sahaja. Arabic uses Amiri, RTL, line-height 2.1 (`.arabic`).
- **Tools:** in-lecture keyword search with highlighting, "Salin Semua Teks" (title + YouTube link
  + every row in the current mode), per-row Copy (title, timestamp, both texts, `youtu.be/<id>?t=`
  link), per-row bookmark, "Muat Turun Nota (PDF)" = `window.print()` with `@media print` styles
  (`.no-print`, `.print-only`, `.print-row`).

## 6. Admin: Dars Syeikhuna generator (`DarsGenerator.tsx`)

- Fields: YouTube URL (any common form; `extractYoutubeId`), Malay title (auto-filled from
  `/api/oembed`), Arabic title, Type, Category (datalist), Series + Episode (Bersiri only), raw
  transcript textarea or `.txt` / `.srt` upload.
- Live preview table of parsed rows (incomplete rows highlighted), then **Generate & Publish** →
  `publishVideo(video, rows, editId?)`:
  - new: appends the `Dars_Videos` row + all transcript rows (one API call each);
  - edit: updates the video row, deletes that video's old transcript rows (verified by
    `video_id`), appends the new ones.
- Delete: `deleteRecord("videos", id)` removes the transcript rows first, then the video row.
- All mutations are admin-cookie-guarded server actions, serialised and run through
  `runExclusive` in the browser (quota-safe).

## 7. Bilingual transcript parser (`src/lib/transcriptParser.ts`)

`parseTranscript(raw) → { time_seconds, time_display, arabic_text, malay_translation }[]`

- A **timestamp starts a new row**. Accepted: `[01:25]`, `(01:25)`, `01:25 text on same line`,
  `1:02:03`, SRT `00:01:25,000 --> 00:01:30,000` (end time ignored; SRT index numbers skipped).
  Regex: `^\[?\(?((?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)\)?\]?\s*(?:-->\s*\S+)?\s*(.*)$`.
- Every following line until the next timestamp belongs to that row. Each line (or each part of
  `Arabic | Malay` written on one line) is classified with `isArabic()` (more than 50% of its letters
  are Arabic-script). Arabic parts are joined into `arabic_text`, the rest into `malay_translation`.
- Text before the first timestamp goes into a row at `00:00`. Rows with no text are dropped.

Example input:

```
[00:05]
بسم الله الرحمن الرحيم
Dengan nama Allah Yang Maha Pemurah lagi Maha Penyayang.
01:25 الحمد لله | Segala puji bagi Allah
```

## 8. Where the switch is checked (for reference)

`src/components/nav.ts` (nav links), `src/components/Shell.tsx` (bottom-nav columns),
`src/app/page.tsx` (Home card + video read), `src/lib/notesQuery.ts` (global search groups),
`src/app/admin/page.tsx` + `src/components/admin/AdminDashboard.tsx` (admin tab + data),
`src/components/ContinueCard.tsx`, `src/components/BookmarksDrawer.tsx` (saved Dars items),
both Dars route files (404).
