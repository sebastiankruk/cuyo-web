# Tasks

## 1. OpenSpec and Spec Sync

- [x] 1.1 Scaffold `openspec/changes/polish-hex-material-and-dev-config/`.
- [x] 1.2 Sync new scenarios into `openspec/specs/presentation/spec.md` and
      `openspec/specs/ops-quality-parity/spec.md`.
- [x] 1.3 Validate with `npx --no-install openspec validate --strict --all`.

## 2. Hex Material Trim Containment

- [x] 2.1 Add optional `shape: "square" | "hex" = "square"` parameter to `materialStrokes`
      (`render/art/base-tile.ts`) with hex-interior geometry for all 6 materials.
- [x] 2.2 Pass `"hex"` from `drawCell` (`render/board.ts`) on hex tiles.

## 3. Dev Progress Gate and Hostname Cleanup

- [x] 3.1 Update `vite.config.ts` to use `loadEnv`, export `resolveAllowedHosts` and
      `resolveGateOnProgress`, drop hardcoded personal tunnel default, and keep
      `COVERAGE_FLOORS` exported.
- [x] 3.2 Ensure `app/build-stamp.d.ts` and `app/level-cards.ts` wire `GATE_ON_PROGRESS`.
- [x] 3.3 Create gitignored `.env.local` with local tunnel hostname (`CUYO_ALLOWED_HOSTS`).
- [x] 3.4 Scrub `.kruk.me` hostnames from `docs/deployment.md`, `docs/android.md`,
      `docs/tunnel-dev.md`, `deploy/nginx.conf.example`, `docker-compose.prebuilt.yml`,
      `.agents/workflows/ux-audit.md`, and `AGENTS.md`.

## 4. Tests and Changelog

- [x] 4.1 Add hex material interior-clearance tests in `render/art/base-tile.test.ts` and
      tighten `render/art/tiling-override.test.ts` (including a falling/isolated hex).
- [x] 4.2 Add `vite-config.test.ts` testing `resolveGateOnProgress` and
      `resolveAllowedHosts`.
- [x] 4.3 Record updates under `## [1.0.2] - 2026-12-31` in `CHANGELOG.md`.

## 5. Archive, Verify, and Push

- [x] 5.1 Archive `polish-hex-material-and-dev-config` and run `make openspec-sync-dropbox`.
- [x] 5.2 Run `CUYO_AI_MODE=1 make check`, `make validate-release`, `make lint-symlinks`,
      and `openspec validate --strict --all`.
- [x] 5.3 Restart `make dev`, verify `virtual:build-stamp` via the configured tunnel host, commit
      and push to `release/1.0.2`, and verify all PR #78 CI checks pass green.
