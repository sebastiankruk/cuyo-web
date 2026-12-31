# Tasks

## 1. OpenSpec and Spec Sync

- [x] 1.1 Scaffold `openspec/changes/fix-hex-tiling-rendering/` with `proposal.md`,
      `specs/presentation/spec.md`, `design.md`, and `tasks.md`.
- [x] 1.2 Sync modified `Board rendering` and `Draw command rendering` requirements into
      `openspec/specs/presentation/spec.md`.
- [x] 1.3 Validate with `npx --no-install openspec validate --strict --all`.

## 2. Implementation

- [x] 2.1 Flip hex stagger sign in `cellOrigin` and invert it in `cellAt`
      (`render/geometry.ts`), citing `src/spielfeld.cpp:908-911` and `428-432`.
- [x] 2.2 Export and align `hexContactsFor` (`render/board.ts`) with upstream
      `src/blopgitter.cpp:164-166` and `HEX6_SHIFTED` / `HEX6_UNSHIFTED` (normal + mirror).
- [x] 2.3 Replace `^` chevron polylines in `resolveTilingOverride`
      (`render/art/tiling-override.ts`) for `hex-facet` `sub = 1..5` with 2-point flush
      flat-top hex seam segments supporting optional `quarter = 0`.
- [x] 2.4 Gate tiling-override cross-cell strokes in `drawLayeredOps` (`render/board.ts`) on
      `op.kind === targetKind` and soften matching-kind seam styling while preserving
      out-of-range fallback safety.
- [x] 2.5 Update hex stagger descriptions in `app/goals.ts`.

## 3. Regression Tests

- [x] 3.1 Update and expand `render/geometry.test.ts` (upward hex shift, bottom-row bounds,
      `cellAt` round-trips).
- [x] 3.2 Update and expand `render/presentation.test.ts` (upward offset for `hexFlip = 0`
      and `hexFlip = 1`, bottom-row hex containment).
- [x] 3.3 Add `hexContactsFor` parity suite in `render/board.test.ts` against engine
      `neighbourOffsets` (normal + mirrored).
- [x] 3.4 Expand `render/art/tiling-override.test.ts` (2-point flush `hex-facet` geometry
      across all quarters, real `kacheln6.ld` and `kacheln4.ld` cross-kind stroke isolation
      and zero 3-point chevron assertions).

## 4. Changelog, Verification, and PR

- [x] 4.1 Record fixes under `## [1.0.1]` in `CHANGELOG.md`.
- [x] 4.2 Run `make openspec-sync-dropbox`, `CUYO_AI_MODE=1 make check`,
      `make validate-release`, `make lint-symlinks`, `make coverage`,
      `node scripts/coverage-tiers.mjs`, and `openspec validate --strict --all`.
- [x] 4.3 Commit, push `release/1.0.1`, open PR to `main` (unmerged for visual review), and
      wait for all CI checks to pass green.

## 5. Outer-Edge Hex Facet Containment (1.0.2)

- [x] 5.1 Add optional `hexContacts?: HexContacts` gating and `composeHexBody`-aligned
      inset geometry (`insY`, `edgeFrac`, `topY`, `botY`) to `resolveTilingOverride`
      (`render/art/tiling-override.ts`).
- [x] 5.2 Pass `extra?.hexContacts` through `drawLayeredOps` (`render/board.ts`) and skip
      empty-facet ops before `ctx.save()`.
- [x] 5.3 Add `hexContacts` gating/inset unit tests and a real `kacheln6.ld`
      point-in-polygon containment test in `render/art/tiling-override.test.ts`.
- [x] 5.4 Sync outer-edge containment scenario into `openspec/specs/presentation/spec.md`
      and archive `fix-hex-tiling-rendering`.
