# Proposal: Hex Material Trim Containment, Dev Progress Gate, and Hostname Scrub

## Why

Visual inspection of `kacheln6.ld` ("Tiling I") on `1.0.2` confirmed that the cross-cell
diagonal slivers are gone, but revealed a remaining subtle visual flaw across every
hexagon (both falling and settled): `materialStrokes("blueprint")` draws square-tile corner
dashes that touch and clip across the angled diagonal edges of flat-top hexagons. In
addition, local dev runs manually flip `GATE_ON_PROGRESS` to reach later levels, and
personal deployment hostnames (`*.kruk.me`) are hardcoded across docs, templates, and
`vite.config.ts`.

## What Changes

- Clamp `materialStrokes` (`render/art/base-tile.ts`) strictly inside the flat-top hexagon
  interior when `shape === "hex"` across all materials (`blueprint`, `framed`, `beveled`,
  `gloss`, `striped`, `matte`), and pass the shape hint from `drawCell` (`render/board.ts`).
- Export `GATE_ON_PROGRESS` from `virtual:build-stamp` (`vite.config.ts`,
  `app/build-stamp.d.ts`) defaulting to `false` on local Vite dev servers
  (`command === "serve" && mode === "development"`) and `true` on production builds and
  tests, overridable via `CUYO_GATE_ON_PROGRESS`. Read it in `app/level-cards.ts`.
- Remove hardcoded `.kruk.me` hostnames from `vite.config.ts`, `AGENTS.md`, `docs/*.md`,
  `deploy/nginx.conf.example`, `docker-compose.prebuilt.yml`, and
  `.agents/workflows/ux-audit.md`, loading `CUYO_ALLOWED_HOSTS` via `loadEnv` / `.env.local`
  with generic placeholders in documentation. Preserve SPDX `dev@kruk.me` headers, Android
  `me.kruk.cuyo`, and archived OpenSpec records.
- Add unit and rendering regression tests covering all 6 hex materials, `kacheln6.ld`
  falling/settled containment, and `resolveGateOnProgress` / `resolveAllowedHosts`.

## Capabilities

### Modified Capabilities

- `presentation`: Keep hex material trim strokes strictly inside flat-top hexagon outlines.
- `ops-quality-parity`: Default local dev server runs to ungated catalogue access and load
  allowed tunnel hostnames from environment config without hardcoding personal domains.

## Non-goals

- No changes to `engine/` progress logic, rules, or Cual runtime.
- No changes to SPDX copyright notices or Android `applicationId` (`me.kruk.cuyo`).
- No version bump beyond `1.0.2` (stays on `release/1.0.2` / PR #78).
