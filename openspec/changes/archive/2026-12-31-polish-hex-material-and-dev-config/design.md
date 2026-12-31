# Design: Hex Material Trim Containment, Dev Progress Gate, and Hostname Scrub

## 1. Hex-Contained Material Trims (`render/art/base-tile.ts`, `render/board.ts`)

`composeHexBody` (`render/art/compositor.ts:390-417`) builds a flat-top hexagon inside an
inset rect `[0.06*s .. 0.94*s]` with shoulder `x` at `0.2712*s` and `0.7288*s`.
Square-tile `materialStrokes` (`blueprint`, `framed`, `beveled`, `gloss`, `striped`) placed
endpoints at `rect.x + 0.14*s` (`0.20*s`), which sits outside the sloped hex edge
(`0.204*s` at `y = 0.20*s`) before even counting stroke half-width (`0.0225*s`).

Add an optional 4th parameter `shape: "square" | "hex" = "square"` to `materialStrokes`:

- `shape === "square"` (default): unchanged for all square tiles and existing callers.
- `shape === "hex"`: every material stays >= `0.064 * size` inside the isolated flat-top
  hexagon polygon (well clear of the `0.0225 * size` stroke half-width):
  - `matte`: empty.
  - `gloss`: top highlight at `y = rect.y + 0.12*s`, `x` in `[rect.x + 0.24*s, r - 0.24*s]`.
  - `beveled`: top highlight at `y = rect.y + 0.12*s` and bottom seam at `b - 0.12*s`,
    `x` in `[rect.x + 0.24*s, r - 0.24*s]`.
  - `blueprint`: two top highlight dashes at `y = rect.y + 0.11*s` and two bottom seam
    dashes at `b - 0.11*s`, `x` in `[rect.x + 0.23*s, rect.x + 0.33*s]` and
    `[r - 0.33*s, r - 0.23*s]`.
  - `framed`: inset flat-top hex frame (`hx = rect.x + 0.10*s`, `hr = r - 0.10*s`,
    `hy = rect.y + 0.10*s`, `hb = b - 0.10*s`, `hedge = (hr - hx) * 0.25`) split into upper
    highlight and lower seam polylines.
  - `striped`: upper-left `(0.24, 0.24) -> (0.36, 0.12)` and lower-right
    `(w - 0.36, h - 0.12) -> (w - 0.24, h - 0.24)` highlight diagonals.

`drawCell` (`render/board.ts`) passes `extra?.hexContacts !== undefined ? "hex" : "square"`.

## 2. Dev-Server `GATE_ON_PROGRESS` & Env-Driven Hostnames (`vite.config.ts`)

- Export `resolveAllowedHosts(env)` and `resolveGateOnProgress(isDevServer, env)` for direct
  Node unit testing.
- Load `CUYO_*` variables via Vite's `loadEnv(mode, process.cwd(), "CUYO_")` merged under
  `process.env` so `.env.local` (gitignored) works automatically while shell env overrides.
- Default `ALLOWED_HOSTS` to `[]` (no personal domain hardcoded; Vite already allows
  `localhost` / `127.0.0.1`).
- Serve `GATE_ON_PROGRESS` via `virtual:build-stamp`:
  - `command === "serve" && mode === "development"` -> `false` (all playable levels open).
  - `command === "build"` or `mode === "test"` -> `true` (production and tests stay gated).
  - `CUYO_GATE_ON_PROGRESS=true|1` or `false|0` overrides explicitly.
- Declare `GATE_ON_PROGRESS` in `app/build-stamp.d.ts` and check it in `app/level-cards.ts`
  (`cardState`), leaving `engine/progress/progress.ts` pure and untouched.
- Keep `COVERAGE_FLOORS` exported from `vite.config.ts` while using
  `defineConfig(({ command, mode }) => ...)`.

## 3. Domain Cleanup

Replace personal `.kruk.me` hostnames with generic placeholders (`dev.example.com`,
`preview.example.com`, `cuyo.example.com`) across `docs/deployment.md`, `docs/android.md`,
`docs/tunnel-dev.md`, `deploy/nginx.conf.example`, `docker-compose.prebuilt.yml`,
`.agents/workflows/ux-audit.md`, `vite.config.ts`, and `AGENTS.md`. Preserve SPDX
`dev@kruk.me` headers, Android `me.kruk.cuyo`, and archived OpenSpec records.
