## Why

`cuyo-web` already has a solid headless engine, 92 Vitest files, coverage floors,
and a 12-job CI pipeline, but its repository hygiene, AI knowledge tooling,
secret scanning, release CLI, end-to-end tests, and deployment/observability
infrastructure lag behind the `iqoqo` and `paiku` projects. Bringing it to the
same standard keeps development safe, reproducible, and observable across local
dev (`dev-cuyo.kruk.me`), preview (`pre-cuyo.kruk.me`), and production
(`cuyo.kruk.me`).

## What Changes

- **Phase 1 — Knowledge, agents, and hygiene**:
  - Update `package.json` license to `AGPL-3.0-or-later` and enforce it in
    `licence.test.ts`.
  - Fix React `act(...)` warnings in `app/level-cards.dom.test.tsx`.
  - Upgrade safe devDependencies and refresh `scripts/npm-audit-allowlist.json`.
  - Sync `openspec/changes/cuyo-web/tasks.md` and `docs/roadmap.md`.
  - Standardize agent symlinks (`.claude/skills`, `.opencode/commands`) and add
    `scripts/check_symlinks.py` plus CI enforcement.
  - Add `scripts/codegraph.sh`, `scripts/sync_openspec_dropbox.sh`,
    `scripts/sync_agy_memory.sh`, `.cuyo-mempalace-scope.json`, and
    `.agents/skills/cuyo-*/` + `.agents/workflows/` + `make knowledge-sync*`.
- **Phase 2 — Security and release CLI**:
  - Add fail-closed `scripts/run_secret_scan.py` (pinned `gitleaks 8.30.1`,
    history + working tree), `make secret-scan`, and a `secret-scan` CI job.
  - Add `scripts/version.mjs` (`make version`, `make bump-version`) and
    `scripts/validate-release.mjs` (`make validate-release`).
- **Phase 3 — Playwright E2E suite**:
  - Add `@playwright/test`, `playwright.config.ts`, `e2e/app.spec.ts` covering
    desktop and mobile viewports, `make test-e2e`, and an `e2e` CI job.
- **Phase 4 — Docker, Nginx, OpenObserve, and GHCR release**:
  - Add opt-in frontend error/RUM telemetry (`app/telemetry.ts`, disabled by
    default, same-origin `/otel/v1/logs`).
  - Add hardened multi-stage `deploy/Dockerfile`, `deploy/nginx.conf`,
    `deploy/image-size-budget.txt`, `deploy/otel-collector-*.yaml`,
    `docker-compose*.yml`, `.env.example`, and stdlib Python/shell deploy
    helpers.
  - Add `docs/deployment.md`, CI jobs (`observability`, `nginx`, `docker`), and
    GHCR image publishing in `.github/workflows/release.yml`.

## Capabilities

### New Capabilities

- `ops-quality-parity`: Repository hygiene, symlink governance, CodeGraph and
  MemPalace (`--wing cuyo`) knowledge tooling, fail-closed secret scanning,
  release validation/bump CLI, Playwright E2E testing, and hardened Docker
  Nginx + OpenObserve/OTel deployment and GHCR publishing.

### Modified Capabilities

None. This change does not alter game rules, `.ld` parsing, or Cual execution.

## Impact

- Pure client-side SPA architecture is preserved (no backend database or
  `clone.sh` added).
- Version remains `0.3.0` (`[Unreleased]`) until player-facing features justify
  a release.
- MemPalace mining is strictly isolated to `--wing cuyo` and never collides with
  `iqoqo` or `paiku`.
- Preview/monitoring host ports (`8086`, `5086`, `4337`, `4338`) avoid colliding
  with `iqoqo` (`5080`, `4317`, `4318`) and `paiku` (`8085`, `5085`, `4327`,
  `4328`).
