# Design: Fix Hex Stagger Parity and Tiling Cross-Cell Chevrons

## Upstream Reference Citations

- `src/spielfeld.cpp:908-911` (`Spielfeld::getFeldKoord`):
  `yy = y * gric - mHochVerschiebung - getHexShift(x) * gric / 2;`
- `src/spielfeld.cpp:428-432` (`Spielfeld::spiegelRect`):
  `r.y = gry * gric - r.y - r.h;`
- `src/blopgitter.cpp:164-166` (`BlopGitter::getBesitzVerbindungen`):
  `os = !ld->mSechseck | mSpf->getHexShift(x);`
  `us = !ld->mSechseck | !mSpf->getHexShift(x);`
- `public/levels/kacheln6.ld:88-140`:
  Emits cross-cell quarter draws (`*@(0,1)`, `*@(-1,0.5)`, `*@(1,0.5)`, `level = +1`) using
  `mkaSechseckKacheln.xpm` (`pos = 6 * colour + sub`) onto any occupied neighbour regardless
  of colour.
- `engine/cual-runtime/draw.ts`:
  Defines `VIERTEL_ALLE = -1`, `VIERTEL_ZR = 4`, `VIERTEL_ZU = 8` for destination quarters.

## Decisions

### 1. Hex Column Stagger & Hit Testing (`render/geometry.ts`)

- `cellOrigin(f, x, y)`:
  ```ts
  const row = f.mirror ? GRY - 1 - y : y;
  const shift = columnShift(f.hex, false, x) ? f.size / 2 : 0;
  return { x: x * f.size, y: row * f.size + (f.mirror ? shift : -shift) };
  ```
  - When `mirror = false`, shifted columns move up by `f.size / 2`, matching `spielfeld.cpp:910`.
    Row `GRY - 1` sits at `(GRY - 1) * size` (unshifted) or `(GRY - 1.5) * size` (shifted),
    so both fit inside `GRY * size`.
  - When `mirror = true`, `spiegelRect` flips `-shift` into `+shift` so row `GRY - 1` in a
    shifted column sits at `0 + size / 2`.
- `cellAt(f, px, py)`:
  ```ts
  const shift = columnShift(f.hex, false, x) ? f.size / 2 : 0;
  const adjustedPy = f.mirror ? py - shift : py + shift;
  const rawY = Math.floor(adjustedPy / f.size);
  const row = f.mirror ? GRY - 1 - rawY : rawY;
  ```
  Exact inverse of `cellOrigin` for both unmirrored and mirrored boards.

### 2. Visual Hex Contacts (`render/board.ts`)

Export `hexContactsFor(sim, f, x, y, kind)` and match `blopgitter.cpp:164-166`:
- `dyLogUp = shifted ? -1 : 0`
- `dyLogDn = shifted ? 0 : 1`
- Normal (`mirror = false`): `n: (0, -1)`, `s: (0, 1)`, `nw/ne: (±1, dyLogUp)`,
  `sw/se: (±1, dyLogDn)`.
- Mirrored (`mirror = true`): swap vertical axis (`n: (0, 1)`, `s: (0, -1)`,
  `nw/ne: (±1, dyLogDn)`, `sw/se: (±1, dyLogUp)`).

### 3. Flush Hex Tiling Facets (`render/art/tiling-override.ts`)

Extend `resolveTilingOverride(artKey, pos, rect, quarter = 0)` with an optional `quarter`
argument (keeping 3-arg callers compatible):
- `isAll = quarter < 0`, `isRight = !isAll && (quarter & 4) !== 0`,
  `isBottom = !isAll && (quarter & 8) !== 0`.
- For `hex-facet`:
  - `sub === 0`: keep the 7-point closed flat-top hexagon outline.
  - `sub === 1`: 2-point horizontal seam flush along `seamY = isBottom ? b : y` (top/bottom
    edge of the flat-top hexagon inside the quarter, or `[x + w * 0.27, y]` to
    `[r - w * 0.27, y]` when `isAll`).
  - `sub === 2 | 3`: 2-point diagonal shoulder seam flush along the quarter's flat-top hex
    slope (`hexSlope(isRight, isBottom)` or `[x, cy]` to `[x + w * 0.27, y]` when `isAll`).
  - `sub === 4 | 5`: 2-point tri-junction stitch spanning `t = 0.25..0.75` of
    `hexSlope(isRight, isBottom)`.
- Guarantees every `hex-facet` `sub = 1..5` emits exactly one 2-point straight line strictly
  inside `rect` — zero 3-point `^` chevrons.

### 4. Cross-Kind Tiling Isolation (`render/board.ts`)

Update `drawLayeredOps` to accept `targetKind: number` (the occupied cell's `blob.kind`):
- Pass `op.quarter` into `resolveTilingOverride(picKey, op.pos, rect, op.quarter)`.
- If `geo === null`, preserve the deterministic fallback icon path.
- If `op.kind !== targetKind`, skip drawing so foreign-kind tiling ops never bleed onto
  mismatched neighbours.
- For matching-kind ops (`op.kind === targetKind`), stroke with `entry.seam`,
  `globalAlpha = op.level < 0 ? 0.35 : 0.45`, and `lineWidth = Math.max(1, f.size * 0.035)`.

### 5. Player-Facing Copy (`app/goals.ts`)

Change `"every other column is offset down."` to
`"alternating columns are staggered by half a cell."` for `NeighbourMode.Hex6` and
`NeighbourMode.Hex4`.

### 6. Outer-Edge Hex Facet Gating & Inset Alignment (1.0.2)

`composeHexBody` (`render/art/compositor.ts:390-417`) insets every hexagon by
`0.06 * size` (`0.06*s .. 0.94*s`, shoulder `x` at `0.2712*s` and `0.7288*s`), extending
edges to `0` or `s` only along active `hexContacts`. `drawLayeredOps` previously called
`resolveTilingOverride` with the un-inset quarter `rect` and without `hexContacts`, so
cross-cell `kacheln6.ld` ops (`sub = 3`, `sub = 5`) stroked `0.45`-alpha slivers ~2–3 px
outside open outer diagonal edges.

- Add optional 5th parameter `hexContacts?: HexContacts` to `resolveTilingOverride`
  (preserving 4-arg caller compatibility).
- Map `(sub, isAll, isRight, isBottom)` to the target contact key (`n`, `s`, `nw`, `ne`,
  `sw`, `se`) and return `{ accentIndex, facets: [] }` when `!hexContacts[edge]`.
- When active, align coordinates to `composeHexBody`:
  - `insY = isAll ? h * 0.06 : h * 0.12` (matches `0.06 * size`)
  - `edgeFrac = isAll ? 0.2712 : 0.5424` (matches `(0.06 + 0.24 * 0.88) * size`)
  - `topY = hexContacts.n ? y : y + insY`, `botY = hexContacts.s ? b : b - insY`
- Pass `extra?.hexContacts` from `render()` into `drawLayeredOps` and skip empty facets
  before `ctx.save()`.
- Verify with unit tests for edge gating and inset bounds plus a real `kacheln6.ld`
  point-in-polygon test on a 4-tile cluster and vertical stack (`render/art/tiling-override.test.ts`).

## Test Strategy

1. `render/geometry.test.ts`: signed upward hex shift, bottom-row containment (`<= boardHeight`),
   mirrored hex composition, and `cellAt` hex round-trips (unmirrored & mirrored).
2. `render/presentation.test.ts`: `blobsInRow` updated for upward shift, signed upward
   offset for `hexFlip = 0` and `hexFlip = 1`, and bottom-row hex containment in rendered
   canvas fills.
3. `render/board.test.ts`: direct `hexContactsFor` parity against engine `neighbourOffsets`
   for shifted & unshifted columns plus `mirror: true`.
4. `render/art/tiling-override.test.ts`: all `mkaSechseckKacheln.xpm` sub-facets
   `pos % 6 !== 0` emit strictly 2-point straight segments inside `rect` across all quarters;
   real `kacheln6.ld` and `kacheln4.ld` renders assert Cual emits cross-cell ops (non-vacuous),
   zero foreign-kind strokes land inside mismatched neighbour cells, and zero 3-point chevron
   polylines are stroked anywhere on the board.
