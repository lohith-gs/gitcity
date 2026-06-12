# 🏙️ GitCity

Visualize any public GitHub repository as a living low poly 3D city.

Every file is a building. Commits make buildings grow — from huts (1–2 commits)
through small buildings and mid-rises up to skyscrapers (10+ commits). Folders
become neighborhoods that ring outward from the city center in the order they
were founded. Deleted files stay behind as faded ruins.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000, paste a repo URL (e.g. `https://github.com/facebook/react`),
or go straight to a shareable URL like `/vercel/swr`.

### Rate limits

Without auth, GitHub allows **60 API requests/hour**, so commit analysis is
budgeted adaptively (small repos work fine; big ones get a partial-history
notice). To raise the limit to 5000/hour, create `.env.local`:

```
GITHUB_TOKEN=ghp_yourtoken
```

The token stays server-side — all GitHub calls go through the `/api/gh` proxy.

## Deploy (Vercel)

GitCity needs a server runtime (the `/api/gh` proxy runs server-side), so it
deploys as a Next.js app rather than a static site. Vercel is zero-config:

1. Push this repo to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new) — Next.js is auto-detected.
3. Add a `GITHUB_TOKEN` environment variable in the project settings
   (Production + Preview). It stays server-side and is never sent to the browser.
4. Deploy. Every push to `main` redeploys automatically.

Without a token the deploy still works at GitHub's 60 req/hour limit; the token
raises it to 5000/hour. Never commit the token — `.env.local` is gitignored.

## How the city is built

| Repo fact | City feature |
| --- | --- |
| File | Building |
| Commits touching a file | Building height (10+ = skyscraper) |
| Lines of code | Building footprint |
| Folder | Neighborhood/district |
| Folder age | Distance from city center (oldest = downtown) |
| File type | Color (`.tsx` blue, `.ts` purple, `.css` pink, `.json` yellow, `.md` green) |
| Deleted file | Crumbled ruin at its original site |

## Controls

Google-Maps-style navigation:

- **Drag** — pan across the city · **Shift/⌘ + drag** (or right-drag) — rotate · **Scroll** — zoom toward the cursor
- **Hover** a building — file name, commits, last modified, contributors
- **Click** a building — full commit history side panel
- **Top right** — contributor filter + collapsible legend
- **Bottom** — drag the timeline to watch the city at any point in history

## Stack

Next.js 14 (App Router) · React Three Fiber + drei · postprocessing (bloom) · GSAP · Zustand · Tailwind CSS · GitHub REST API

Repos with 1000+ files are capped to the 500 most active files (a notice is shown).

## Troubleshooting

**`Error: Cannot find module './NNN.js'`** — the `.next` cache got corrupted by
two Next processes touching it at once (e.g. a build running alongside `next dev`).
Fix:

```bash
pkill -f "next dev"
rm -rf .next
npm run dev
```
