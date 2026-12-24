# Performance notes: production build

Measured on 2026-12-23 against `next build` + `next start` (Next.js 16.4.5) on localhost. These are findings only. Nothing here has been implemented.

## How it was measured

- **Routes:** `/`, `/projects/studymind`, `/resume`.
- **Profiles (Chromium via Playwright, cache disabled, median of 3 cold loads):**
  - Desktop: "Desktop Chrome" device, unthrottled.
  - Phone: "iPhone 13" device, unthrottled.
  - Throttled phone: iPhone 13 on DevTools "Slow 4G" (562.5 ms RTT, 180 kB/s down) with 4× CPU slowdown.
  - First visit: the same pages with the intro allowed to play. Every other run marks the intro as already seen, like a repeat visit in the same tab.
- **Metrics:** transferred bytes from the Chrome DevTools Protocol, FCP/LCP from `PerformanceObserver`, and long tasks.
- **Bundle composition:** from `next analyze --output` plus `next analyze export`.
- **Caveats:**
  - `next start` serves gzip. Vercel serves brotli from a CDN, so real transfer sizes for text assets will be somewhat smaller.
  - The machine was busy (load average ~16), so treat timings as rough and byte counts as exact.
  - TTFB is not meaningful on localhost.

## Results

| Profile | Route | Requests | Transferred | FCP | LCP | Load |
|---|---|---:|---:|---:|---:|---:|
| Desktop | `/` | 26 | 897 KB | 36 ms | 1548 ms | 61 ms |
| Desktop | `/projects/studymind` | 17 | 562 KB | 44 ms | 44 ms | 66 ms |
| Desktop | `/resume` | 16 | 541 KB | 36 ms | 36 ms | 67 ms |
| Phone | `/` | 21 | 719 KB | 36 ms | 1528 ms | 61 ms |
| Phone | `/projects/studymind` | 17 | 562 KB | 32 ms | 32 ms | 59 ms |
| Phone | `/resume` | 16 | 541 KB | 32 ms | 32 ms | 63 ms |
| Phone, Slow 4G, 4× CPU | `/` | 20 | 648 KB | 1280 ms | **6836 ms** | 5376 ms |
| Phone, Slow 4G, 4× CPU | `/projects/studymind` | 17 | 562 KB | 1312 ms | 1372 ms | 4801 ms |
| Phone, Slow 4G, 4× CPU | `/resume` | 16 | 541 KB | 1268 ms | 1268 ms | 4750 ms |
| Desktop, first visit (intro) | `/` | 28 | **11.5 MB** | 28 ms | 120 ms* | 51 ms |
| Phone, first visit (intro) | `/` | 23 | **9.7 MB** | 32 ms | 4100 ms* | 55 ms |
| Phone, Slow 4G, 4× CPU, first visit | `/` | n/a | 9.6 MB | n/a | page revealed after **61.3 s** | n/a |

\* On a first visit, the LCP is the intro poster or video, not the page.

Where the bytes go on every route (desktop, after first visit):

| Asset type | Transferred (gzip) |
|---|---:|
| Fonts (`archivo.ttf` 249 KB, `inter.woff2` 48 KB) | 296 KB |
| JavaScript (shared by all three routes) | 219–223 KB |
| CSS | 8 KB |
| HTML | 6–13 KB |
| Images | 1 KB (`/resume`), 25 KB (project page), 357 KB (`/` desktop) |

Client JS by source (`next analyze`, compressed, identical on all three routes): Next.js runtime + React DOM 209 KB, gsap (core, ScrollTrigger, SplitText) 47.5 KB, `content.json` 14.7 KB, `Content.tsx` 7.4 KB, everything else under 3 KB each. Long tasks were effectively zero even at 4× CPU (total blocking time 0 ms in every profile), so JavaScript execution is not the bottleneck. Bytes and the hero's reveal timing are.

## Findings, ranked by impact on a phone's first load

### 1. The intro video dominates first visits and stalls on slow connections

- **Evidence:**
  - `intro-study.mp4` (desktop, 1920×1080) is 10.8 MB and `intro-mobile.mp4` (portrait, 1080×1920) is 9.0 MB, for a 13.7 s clip. That's about 6.3 and 5.4 Mbit/s, roughly 30× the weight of the rest of the page.
  - On Slow 4G the portrait clip can't stream in real time: it needs ~670 kB/s against 180 kB/s available. The intro waits for the clip to end before revealing the page, so the site appeared only after **61 s** unless the visitor tapped Skip.
- **Suggested fix, in rising order of effort:**
  - Re-encode both clips at a lower bitrate. A 720×1280 portrait clip at ~1.5–2 Mbit/s H.264 would be about 2.5–3.5 MB.
  - Optionally add an AV1/HEVC `<source>` with an H.264 fallback.
  - Reveal the page or skip automatically when the clip stalls (a `waiting` event lasting more than a second or two), or when `navigator.connection.saveData` is set.
- **Trade-off:** the intro is an approved design element. Re-encoding risks visible banding in the white-out at the end, so the owner should compare encodes side by side. An auto-skip changes behaviour for slow visitors, though only for the better.

### 2. The home hero stays hidden until JavaScript, fonts and a long letter animation finish

- **Evidence:**
  - An inline script in `layout.tsx` adds `motion-boot`, which sets `visibility: hidden` on the hero (`motion.css`).
  - `MotionLayer` then waits for `document.fonts.ready` (capped at 1.5 s) before running a SplitText letter animation on the H1 (1.15 s plus a 28 ms stagger per letter).
  - The H1 is the home page's LCP element. Its LCP is 1.5 s even on localhost with nothing to download, versus 30–45 ms on the other routes. On the throttled phone, FCP is 1.3 s but LCP is **6.8 s**.
  - Search engines and Core Web Vitals see that 6.8 s figure.
- **Suggested fix:**
  - Start the H1 animation from a visible state, for example animating `transform` only, so the LCP lands at first paint.
  - Or drop the `document.fonts.ready` wait for the hero, which uses `font-display: swap` anyway.
  - Or shorten the H1 timeline.
- **Trade-off:** this changes how the hero entrance feels. It's a motion-design call for the owner, not a pure engineering one.

### 3. A 643 KB TrueType font loads on every route

- **Evidence:**
  - `public/convergence/assets/archivo.ttf` (658,596 bytes, a variable font with width 62–125% and weight 100–900) is declared as `format("truetype")` in `globals.css`.
  - It transfers 249 KB gzip on every first page view. That's 44% of the 562 KB on `/projects/studymind` and 46% of `/resume`, more than all the JavaScript.
  - On Slow 4G that's about 1.4 s of bandwidth.
  - For comparison, Brotli-11 of the same file is 196 KB, a rough proxy for an unsubsetted woff2.
- **Suggested fix:**
  - Convert to woff2 and subset to the Latin characters the site uses.
  - If only a few widths are used, pin the `wdth` axis to that range or to static instances.
  - Consider `<link rel="preload">` for the subset.
  - A Latin subset of a two-axis variable font is typically well under 100 KB woff2. That's an estimate: I couldn't measure it without fonttools, which isn't installed.
- **Trade-off:** one more build or asset step to maintain. A missing glyph would fall back to Inter or Arial.

### 4. Every route downloads the same 219 KB of JavaScript, including data and code it doesn't use

- **Evidence:**
  - The Next.js/React runtime (209 KB compressed per `next analyze`) is unavoidable.
  - On top of it:
    - gsap with ScrollTrigger and SplitText adds 47.5 KB.
    - The whole of `content.json` (85 KB raw, 14.7 KB compressed) ships to every route, including case-study text for all 18 projects on `/resume` and on each project page.
    - The project page also bundles `Intro.tsx`, because `MotionLayer` imports the `INTRO_SEEN` constant from it.
- **Suggested fix:**
  - Read `content.json` in the server components and pass each client component only the slice it renders.
  - Move `INTRO_SEEN` into a tiny constants module.
  - Load SplitText only on routes that use it.
  - Expected saving: about 15–25 KB compressed per route.
- **Trade-off:** a modest refactor of `Portfolio`/`CasePage` props. The gain is small next to findings 1–3.

### 5. Home loads ~330 KB of JPEG previews on desktop

- **Evidence:**
  - Even with `loading="lazy"`, the first rail of project previews downloads on desktop: `arm.jpg` 91 KB, `fitforge.jpg` 71 KB, `campaign.jpg` 54 KB, `tcp.jpg` 46 KB, `arns.jpg` 39 KB.
  - Other previews are already WebP at about 25 KB (`asl.webp`, `studymind.webp`).
  - On a phone, only about 107 KB of images loads.
- **Suggested fix:** convert the remaining JPEG previews to WebP/AVIF at the displayed size, or serve them through `next/image`.
- **Trade-off:** regenerated assets have to be checked for visual parity. The saving is roughly 200 KB on desktop home, and less on phones.

### 6. (Hygiene, no runtime cost) unused animation code and dependency

- **Evidence:** the `motion` package and every component that imports it (`src/components/{sections,ui,animations,signal}`) are unreachable from any route. Nothing in `src/app`, `src/components/convergence` or `src/components/motion` imports them, and `next analyze` shows none of them in any client bundle.
- **Suggested fix:** delete them, and drop `motion` from `package.json`.
- **Trade-off:** none for users, since none of this ships to browsers. It's a smaller install and less code to maintain.

## Reproducing

The scripts used are kept outside the repo, in the git-excluded `.sleepytoken/up/`: `perf.mjs`, `lcp.mjs`, `intro-slow.mjs`. To repeat the bundle part:

```bash
npm run build
npx next analyze --output --snapshot perf
npx next analyze export --snapshot perf > graph.jsonl
```
