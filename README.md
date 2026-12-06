# Infinitile

**An endless wallpaper library.** A cursor-driven infinite canvas of **1,653 wallpapers across 52 collections**, plus live feeds from free wallpaper APIs — all in one fast, mobile-friendly dashboard.

[![Star on GitHub](https://img.shields.io/github/stars/HOTHEAD01TH/Infinitile?style=flat-square&logo=github&color=ff5c33)](https://github.com/HOTHEAD01TH/Infinitile/stargazers)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?style=flat-square&logo=tailwindcss)](https://tailwindcss.com)
[![License](https://img.shields.io/badge/licence-MIT-6b7280?style=flat-square)](#licence)

---

## What it is

The landing page is a single screen: every wallpaper in the repo tiled onto an
infinite canvas that pans toward your cursor (`@componentry/infinite-image-field`,
installed through the shadcn CLI and extended for touch, idle drift, tile caching
and reduced motion).

The dashboard is where you actually live. Collections in the sidebar, instant
search, sort, favourites, a full-size preview with a floating control panel, and
downloads at the exact size you need.

## Features

- **Infinite canvas landing** — your own wallpapers, panning with the pointer, one screen, no scroll
- **1,653 local wallpapers** across 52 collections (anime, nord, flowers, brutalism, …) served straight from the repo folders
- **Live API feeds** — Wallhaven, Openverse, Lorem Picsum out of the box; Unsplash, Pexels and Pixabay with a free key
- **Search & sort** — by name, collection, resolution, file size, or shuffle
- **Favourites** — heart anything, kept in `localStorage`, no account needed
- **Preview dock** — sized preview with keyboard (← →), swipe, save, share and full-size links
- **Downloads at any size** — Original, 3840×2160, 2560×1600 or 1170×2532, resized on the fly with sharp
- **Fast** — 72 cards per batch, `content-visibility`, WebP thumbnails with `srcset`, no layout shift, 60 fps scrolling
- **Responsive** — 320 px phone to ultrawide, with a real mobile drawer and touch targets

## Quick start

```bash
git clone https://github.com/HOTHEAD01TH/Infinitile.git
cd Infinitile
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Production build:

```bash
npm run build
npm start
```

## Live wallpaper sources

The **Live sources** section in the sidebar queries these APIs from the server
(`/api/online`), so there is no CORS trouble and no key in the browser.

| Source | Works without a key | Notes |
| :-- | :-- | :-- |
| [Wallhaven](https://wallhaven.cc/help/api) | ✅ | SFW only, 1920×1080+, search and monthly top list |
| [Openverse](https://api.openverse.org/v1/) | ✅ | CC-licensed photos from 80+ sources |
| [Lorem Picsum](https://picsum.photos) | ✅ | Fixed curated set, sequential pages, no search |
| [Unsplash](https://unsplash.com/developers) | 🔑 `UNSPLASH_ACCESS_KEY` | Best editorial quality |
| [Pexels](https://www.pexels.com/api/) | 🔑 `PEXELS_API_KEY` | Large library |
| [Pixabay](https://pixabay.com/api/docs/) | 🔑 `PIXABAY_API_KEY` | Photos, illustrations, vectors |

Add any key you have to `.env.local` and restart:

```bash
cp .env.example .env.local
# UNSPLASH_ACCESS_KEY=...
# PEXELS_API_KEY=...
# PIXABAY_API_KEY=...
```

Sources without a key show an inline "add a key" panel instead of failing
silently. Remote downloads are proxied through `/api/online/file`, which only
fetches from the providers' own CDNs and can resize or crop on the fly.

## Project structure

```
app/
  page.tsx                  landing page (static)
  browse/page.tsx           dashboard shell
  api/img/[id]/route.ts     local originals + on-demand resizing
  api/online/route.ts       live source search proxy
  api/online/file/route.ts  allow-listed remote image proxy
components/
  ui/infinite-image-field   the canvas component
  landing/hero.tsx          landing layout and copy
  browse/                   sidebar, grid, lightbox, live feeds
  site/                     logo mark, GitHub star button
lib/
  wallpapers.ts             manifest loading (server)
  media.ts                  thumbs, URLs, download targets
  online.ts                 provider normalisers
  providers.ts              provider catalogue
scripts/
  build-manifest.mjs        scan folders → wallpapers.json + 720px thumbs
  build-small-thumbs.mjs    360px mobile variants
```

The wallpaper folders (`anime/`, `nord/`, `flowers/`, …) are left exactly as they
are. Originals are streamed from disk by the API route, so nothing is duplicated
into `public/`.

## Scripts

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Dev server on :3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run manifest -- --force` | Re-scan wallpapers, rebuild `public/data/wallpapers.json` + 720 px thumbs |
| `npm run thumbnails` | Rebuild the 360 px mobile thumbnails |

Add wallpapers, then run `npm run manifest` and `npm run thumbnails` to pick them
up.

## Performance notes

- Cards render in batches of 72 as you approach the end of the grid, with `content-visibility: auto` so offscreen tiles cost nothing.
- Thumbnails are 360 w / 720 w WebP with `srcset`, `loading="lazy"`, fixed aspect boxes and an average-colour placeholder — no layout shift.
- The hero canvas caches every photo pre-scaled at tile size, caps DPR at 2, pauses when scrolled away or hidden, and renders a still wall for `prefers-reduced-motion`.
- Previews load a 1800 px WebP; the untouched original is only fetched when you ask for it.
- Measured: ~60 fps while scrolling 1,100+ cards, FCP ≈ 170 ms on the dashboard, 141 kB first-load JS.

## Wallpaper credits

Every image belongs to its original creator. This repository is a curated
collection for personal use — if something is yours and you would rather it were
not here, open an issue and it will be removed.

Live results keep their own attribution: each preview links back to the source
page (Wallhaven, Openverse, Unsplash, …).

## Built with

[Next.js 15](https://nextjs.org) · [Tailwind CSS 4](https://tailwindcss.com) ·
[shadcn/ui](https://ui.shadcn.com) ·
[Componentry `infinite-image-field`](https://componentry.dev/docs/components/infinite-image-field) ·
[sharp](https://sharp.pixelplumbing.com) · [lucide](https://lucide.dev)

## Licence

MIT for the code. The wallpapers themselves are not MIT — see credits above.
