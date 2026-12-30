# Art Pipeline Spike: Tiling Levels (`kacheln4`, `kacheln6`)

Date: 2026-12-30  
OpenSpec task: `8.4`

## Question

Can the generic neighbour-mask variant compositor (`render/art/compositor.ts` —
`schema16`, `schema5`, `schema4`, `schemaDiag16`, `schemaDiag2`, `schemaHex4`,
`schemaHex8`) generate all variants required by the tessellation levels `kacheln4.ld`
("Tiling II") and `kacheln6.ld` ("Tiling I")?

## Findings

**No — generic neighbour schemas cannot cover them directly.**

1. **`kacheln4.ld` (`Kacheln_Viereck`):**
   - Uses `mkaViereckKacheln.xpm` (50 icons: 5 colours × 10 sub-tile facets),
     `mkaViereckRahmen.xpm` (8 frame border pieces), and `mkaViereckFall.xpm` (5 icons).
   - Cual computes parity from `(loc_x + loc_y + verschiebung@@) % 2` and cross-cell
     draws triangular sub-tiles belonging to randomly initialized neighbour variables
     (`dreieck_unten`, `dreieck_rechts`) onto `@(0,1)` and `@(1,0)`.
2. **`kacheln6.ld` (`Kacheln_Sechseck`):**
   - Uses `mkaSechseckKacheln.xpm` (30 icons: 5 colours × 6 facet positions) and
     `mkaSechseckRahmen.xpm` (4 frame border pieces) under `neighbours_hex6`.
   - Cual composes hexagons, connecting squares, and triangles across hex sub-quarters
     (`Q_TL_BL`, `Q_TR_BR`, `Q_BR_TR`, `Q_BL_TL`) using per-blob variables
     (`quadrat_links`, `quadrat_unten`, `quadrat_rechts`, `dreieck_links`,
     `dreieck_rechts`).
3. **Related tiling levels in Standard track:**
   - `kacheln5.ld` (`mkaFuenfeck*.xpm`) and `kachelnR.ld` (`mkaRhombus*.xpm`) follow the
     exact same pattern.

## Decision

Adopt **per-level / per-key art overrides** in
[`render/art/tiling-override.ts`](../render/art/tiling-override.ts):

- `TILING_OVERRIDES` explicitly registers all 11 tiling picture keys (`kacheln4`,
  `kacheln6`, `kacheln5`, `kachelnR`) with their exact upstream icon counts.
- `resolveTilingOverride(artKey, pos, rect)` produces crisp flat-vector facet/frame
  polylines indexed by `(pos, kind)` without modifying the generic compositor or
  touching `engine/`.
- Out-of-range `pos` values still fall through to `drawFallbackIcon`, preserving
  deterministic safety.

## Verification

Verified by `render/art/tiling-override.test.ts` against real compiled `kacheln4.ld`
and `kacheln6.ld` simulations and renderer calls, confirming all declared tiling keys
resolve with zero missing-icon fallbacks.
