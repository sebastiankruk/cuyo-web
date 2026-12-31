# ops-quality-parity Specification

## Purpose
Defines repository engineering parity requirements across AI knowledge tooling,
symlink governance, secret scanning, release CLI checks, Playwright end-to-end
testing, and hardened Docker Nginx + OpenObserve/OTel deployment.

## Requirements

### Requirement: Canonical agent symlink governance

All tool-specific skill, workflow, and rule directories (`.agent`,
`.opencode/skills`, `.opencode/commands`, `.opencode/agents`,
`.github/copilot.md`, `.github/skills`, `.gemini/skills`, `.claude/skills`)
SHALL be relative symlinks targeting `.agents/` and SHALL be verified by
`scripts/check_symlinks.py` locally and in CI.

#### Scenario: Broken or non-symlink entry fails verification

- **WHEN** any required agent-tool path is missing, dangling, or replaced by a
  directory copy
- **THEN** `python3 scripts/check_symlinks.py` exits non-zero naming the path

### Requirement: Isolated memory and OpenSpec sync tooling

Knowledge tooling SHALL provide `scripts/codegraph.sh`,
`scripts/sync_openspec_dropbox.sh`, `scripts/sync_agy_memory.sh` (with
fail-closed secret redaction), and MemPalace wrappers pinned strictly to
`--wing cuyo`.

#### Scenario: Cross-wing or sensitive mining target is rejected

- **WHEN** `run_mine.py` receives a sensitive path or a manifest whose wing is
  not `cuyo`
- **THEN** it exits non-zero without invoking `mempalace mine`

### Requirement: Fail-closed secret scanning

`scripts/run_secret_scan.py` SHALL require the pinned `gitleaks` version and
scan both full git history and the working tree, failing closed on missing
scanner, version mismatch, or findings.

#### Scenario: Synthetic credential in working tree fails scan

- **WHEN** `scripts/run_secret_scan.py --tree` scans a directory containing a
  credential pattern
- **THEN** it exits non-zero

### Requirement: Version and release CLI validation

`scripts/version.mjs` and `scripts/validate-release.mjs` SHALL report and bump
semver consistently across `package.json`, `package-lock.json`, and
`CHANGELOG.md`, refusing empty `[Unreleased]` sections and licence drift.

#### Scenario: Package licence matches AGPL-3.0-or-later

- **WHEN** `make validate-release` or `licence.test.ts` runs
- **THEN** `package.json` declares `AGPL-3.0-or-later`

### Requirement: Playwright end-to-end verification

A Playwright test suite in `e2e/` SHALL verify the built app across desktop and
mobile Chromium viewports, covering catalogue boot, licence notice, progress
gating, canvas pixel rendering, rules dialog pause/close, controls, and
`localStorage` progress persistence.

#### Scenario: E2E suite verifies rendered board canvas

- **WHEN** an unlocked level is launched in Playwright
- **THEN** the board canvas is visible with non-zero size and non-blank pixels

### Requirement: Hardened Docker Nginx and OpenObserve observability

The project SHALL ship a multi-stage unprivileged Nginx Dockerfile, plain-HTTP
origin config on port `8080`, hardened Compose stacks using non-colliding ports
(`8086`, `5086`, `4337`, `4338`), credential-free OTel Collector configs, opt-in
client telemetry (`VITE_OTEL_ENABLED`), image-size budget enforcement, and GHCR
image publishing in `.github/workflows/release.yml`.

#### Scenario: Telemetry is disabled by default and never embeds credentials

- **WHEN** `VITE_OTEL_ENABLED` is unset or not `"true"`
- **THEN** `app/telemetry.ts` sends no network requests

#### Scenario: Dev server unlocks playable catalogue without hardcoding personal hostnames

- **WHEN** Vite runs the local dev server (`command = "serve"`, `mode = "development"`)
  or reads `CUYO_ALLOWED_HOSTS` from environment / `.env.local`
- **THEN** `virtual:build-stamp` defaults `GATE_ON_PROGRESS` to `false` (while
  production builds and tests default to `true`, overridable via
  `CUYO_GATE_ON_PROGRESS`) and no personal `.kruk.me` deployment hostname is
  hardcoded in config, docs, or deployment templates
