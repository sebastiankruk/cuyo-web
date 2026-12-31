# Proposal: Fix Hex Stagger Parity and Tiling Cross-Cell Chevrons

## Why

Visual inspection of `kacheln6.ld` ("Tiling I") exposed two P0 rendering defects on hex and
tiling levels:

1. **Floating `^` chevrons on settled hex tiles:** `resolveTilingOverride`
   (`render/art/tiling-override.ts`) emits a literal 3-point `^` chevron polyline for
   `mkaSechseckKacheln.xpm` sub-facets `pos % 6` in `1..5`, and `drawLayeredOps`
   (`render/board.ts`) strokes cross-cell tiling ops onto neighbouring cells even when
   `op.kind !== targetKind`. Because `kacheln6.ld` emits `*@(0,1)`, `*@(-1,0.5)`, and
   `*@(1,0.5)` onto any occupied neighbour regardless of colour, every settled tile shows
   detached chevrons in its neighbours' colours while mid-air falling pieces show none.
2. **Inverted hex column stagger and bottom-row clipping:** `cellOrigin`
   (`render/geometry.ts`) adds `+ f.size / 2` instead of subtracting `- f.size / 2` for
   shifted columns (`columnShift === true`), contradicting upstream `src/spielfeld.cpp:908-911`
   (`yy = y * gric - mHochVerschiebung - getHexShift(x) * gric / 2`) and the engine's
   `HEX6_SHIFTED` / `HEX6_UNSHIFTED` neighbour tables (`engine/game-core/constants.ts`).
   `hexContactsFor` (`render/board.ts`) inverted `dyUp` / `dyDn` to compensate, leaving
   visual diagonal adjacency shifted by a full row relative to gameplay match rules and
   clipping bottom-row odd-column hexes half a cell below the canvas.

## What Changes

- Align `cellOrigin` and `cellAt` (`render/geometry.ts`) with upstream
  `src/spielfeld.cpp:908-911` and `src/spielfeld.cpp:428-432` so shifted hex columns move
  half a cell upward (inverted under `mirror = true`), keeping row `GRY - 1` strictly inside
  `boardHeight(size)`.
- Export and align `hexContactsFor` (`render/board.ts`) with upstream
  `src/blopgitter.cpp:164-166` and `HEX6_SHIFTED` / `HEX6_UNSHIFTED`, including `mirror`
  symmetry.
- Replace the 3-point `^` chevron polyline in `resolveTilingOverride`
  (`render/art/tiling-override.ts`) for `hex-facet` (`pos % 6` in `1..5`) with 2-point
  straight seam segments aligned flush with flat-top hex edges, accepting an optional
  `quarter = 0` parameter.
- Gate tiling-override cross-cell strokes in `drawLayeredOps` (`render/board.ts`) on
  `op.kind === targetKind` while preserving deterministic fallback rendering for out-of-range
  `pos` indices, and soften matching-kind seam strokes.
- Gate `hex-facet` cross-cell seam segments on `hexContacts` and align active internal
  endpoints to `composeHexBody`'s `0.06` inset polygon (`render/art/tiling-override.ts`,
  `render/board.ts`), eliminating faint slanted slivers past open outer diagonal hex edges.
- Update hex mode wording in `app/goals.ts` so it describes staggered alternating columns
  accurately regardless of `hexFlip`.
- Add position, coordinate, stroke-colour, and engine-parity regression tests across
  `render/geometry.test.ts`, `render/presentation.test.ts`, `render/board.test.ts`, and
  `render/art/tiling-override.test.ts`.

## Capabilities

### Modified Capabilities

- `presentation`: Fix hex stagger direction, hex diagonal contact alignment, bottom-row
  canvas containment, flush hex tiling facet seams, and cross-kind tiling overlay isolation.

## Non-goals

- No changes to `engine/` (rules, neighbour tables, and Cual runtime remain untouched and
  strictly headless).
- No upstream spritesheets or visual imitation of `cuyo-2.1.0/data/pics`.
- No unrelated UI, layout, or chrome changes outside the two hex detail strings in
  `app/goals.ts`.
