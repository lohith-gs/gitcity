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

- **Drag / scroll** — orbit, zoom, pan
- **Hover** a building — file name, commits, last modified, contributors
- **Click** a building — full commit history side panel
- **Top right** — filter by contributor (their buildings stay lit)
- **Bottom** — drag the timeline to watch the city at any point in history

## Stack

Next.js 14 (App Router) · React Three Fiber + drei · GSAP · Zustand · Tailwind CSS · GitHub REST API

Repos with 1000+ files are capped to the 500 most active files (a notice is shown).
