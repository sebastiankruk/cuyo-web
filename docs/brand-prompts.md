# Nano Banana 3 Brand & Marketing Prompt Pack

Copy-ready prompts for generating Cuyo Web's original visual identity assets with
**Nano Banana 3** (or equivalent image model), matching the app's **clean flat-vector
geometric** aesthetic and colour palette (`#10131a`, `#1a1f2b`, `#5ac8fa`, `#7ee787`,
`#ff7b72`, `#f5d76e`, `#e8ecf5`).

> All artwork must be original. Do **not** feed upstream `cuyo-2.1.0/data/pics`
> spritesheets as image references (`scripts/check-no-upstream-art.sh` enforces zero
> upstream art in bundles).

## 1. App Icon (`1:1`, `1024×1024` PNG)

**Prompt:**

```text
Minimalist flat-vector geometric mobile game app icon on a solid deep slate
background (#10131a). Inside the central 72% safe zone sits a playful yet ultra-crisp
2x2 cluster of puzzle blocks: top-left rounded cyan tile (#5ac8fa) with a tiny crisp
white-slate inner ring (#e8ecf5), top-right chamfered coral tile (#ff7b72) with a
subtle inner diamond stroke, and a fused bottom pair of connected green goal tiles
(#7ee787) bridged seamlessly across the center with two tiny dark dot markers
(#10131a) and one crisp gold accent glint (#f5d76e). Clean solid vector fills, razor
sharp edges, flat modern arcade UI aesthetic inspired by precision puzzle games,
zero 3D shading, zero gradients, zero shadows, zero text, zero borders around the
outer edges, full-bleed #10131a canvas. Square 1:1 composition, 1024x1024.
```

**Negative / Avoid:**

```text
text, letters, watermark, photorealism, 3D render, glossy jelly, lens flare,
outer frame border, rounded corners clipped in white, busy background, pixel noise
```

**How to install into PWA + Android (one command):**

```bash
make ingest-brand-icon SRC=/path/to/cuyo-icon-1024.png
```

That generates all 4 PWA icons (`public/icons/icon-192.png`, `icon-512.png`,
`icon-maskable-512.png` with 72% safe-zone padding on `#10131a`,
`apple-touch-icon.png`) and all 5 Android mipmap densities (`mdpi`–`xxxhdpi`).

## 2. README Hero Banner (`16:9`, `1600×900` PNG)

**Target path:** `docs/images/hero-banner.png`

**Prompt:**

```text
Wide 16:9 clean flat-vector geometric hero banner for an open-source falling-blob
puzzle game. Solid deep slate background (#10131a) with a subtle dark blueprint grid
(#1a1f2b). On the right side, an elegant isometric-free flat vertical cascade of
connected geometric puzzle tiles — cyan rounded squares (#5ac8fa), coral octagons
(#ff7b72), gold diamonds (#f5d76e), and connected green goal hexagons (#7ee787) —
with crisp white-slate inner geometric motifs (rings, chevrons, diamonds, crosses)
showing distinct shapes that snap together seamlessly. Left half intentionally open
and calm dark slate space suitable for crisp README overlay or clean negative space.
Zero text, zero logos, zero watermarks, minimal gradients, sharp flat vector edges,
high contrast, modern indie arcade graphic design. 16:9 aspect ratio, 1600x900.
```

**Negative / Avoid:**

```text
text, gibberish letters, watermark, realistic shadows, clutter, neon glow overload,
3D clay, blurry depth of field, copyrighted arcade characters
```

## 3. GitHub Social Preview / OpenGraph Card (`2:1`, `1280×640` PNG)

**Target:** Upload under GitHub repository **Settings → General → Social preview**
(and optionally keep a copy at `docs/images/social-preview.png`).

**Prompt:**

```text
Ultra-clean flat-vector geometric OpenGraph social preview card, exact 2:1 ratio
(1280x640). Solid deep slate canvas (#10131a) framed by faint dark gridlines
(#1a1f2b). Balanced horizontal composition: centered-left bold geometric emblem
showing a connected 2x2 puzzle cluster in cyan (#5ac8fa), coral (#ff7b72), gold
(#f5d76e), and fused green goal blocks (#7ee787) with tiny dark dot markers; flowing
across the right edge, a delicate scatter of smaller chamfered squares, hexagons,
and diamonds with crisp flat inner line motifs (chevrons, hourglass, rings, stars).
Generous clean breathing room, crisp vector geometry, zero gradients, zero drop
shadows, zero text or typography (text can be added separately in Figma/Canvas or
left purely iconic). 1280x640.
```

**Negative / Avoid:**

```text
text, fake UI chrome, browser windows, watermarks, photorealism, noisy textures,
heavy drop shadows, pastel washout
```

## 4. Gameplay Feature Strip (`16:9`, 3-Panel Showcase)

**Target path:** `docs/images/feature-strip.png`

**Prompt:**

```text
Clean flat-vector geometric 3-panel horizontal showcase banner, 16:9 aspect ratio
(1600x900), deep slate background (#10131a) with crisp thin dividers (#1a1f2b).
Panel 1 (left): square grid puzzle board segment showing seamlessly connected cyan
(#5ac8fa) and coral (#ff7b72) geometric tiles with internal countable seams and
clean motifs (rings, bars, diamonds).
Panel 2 (center): hexagonal grid puzzle board segment showing offset columns of
crisp flat hexagons in green (#7ee787), gold (#f5d76e), and cyan (#5ac8fa) fusing
along diagonal edges.
Panel 3 (right): tessellation mosaic panel of bold geometric diamonds and triangles
snapping into an abstract repeating tiling pattern in #5ac8fa, #ff7b72, #7ee787,
and #f5d76e on #10131a.
Pure crisp flat-vector design, uniform line weights, high readability at small sizes,
zero text, zero watermarks, zero device bezels, zero photorealism.
```

**Negative / Avoid:**

```text
text, labels, phone frames, hands, stock-photo desk, watermarks, 3D renders,
gradients, blur, cluttered icons
```

## Placement Checklist

| Asset | Dimensions | Destination | Status |
| --- | --- | --- | --- |
| App icon | `1024×1024` (1:1) | `public/icons/*.png` + Android mipmaps via `make ingest-brand-icon` | Installed |
| Hero banner | `1600×900` (16:9) | `docs/images/hero-banner.jpeg` (linked from `README.md`) | Installed |
| Social preview | `1280×640` (2:1) | `docs/images/social-preview.jpeg` (upload in GitHub Settings → Social preview) | Copied |
| Feature strip | `1600×900` (16:9) | `docs/images/feature-strip.jpeg` (linked from `README.md`) | Installed |
