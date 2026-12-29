## 1. Phase 1 — Knowledge, Agents, and Hygiene

- [x] 1.1 Update `package.json` license to `AGPL-3.0-or-later` and assert it in `licence.test.ts`
- [x] 1.2 Fix React `act(...)` warnings in `app/level-cards.dom.test.tsx`
- [x] 1.3 Upgrade safe devDependencies and refresh `scripts/npm-audit-allowlist.json`
- [x] 1.4 Sync `openspec/changes/cuyo-web/tasks.md` and `docs/roadmap.md`
- [x] 1.5 Update ignores (`.gitignore`, `eslint.config.js`, `.markdownlint-cli2.jsonc`) and standardize `.claude/skills` + `.opencode/commands` symlinks with `scripts/check_symlinks.py`
- [x] 1.6 Add `scripts/codegraph.sh`, `scripts/sync_openspec_dropbox.sh`, `scripts/sync_agy_memory.sh`, `.cuyo-mempalace-scope.json`, and `.agents/skills/cuyo-mempalace/`
- [x] 1.7 Add `cuyo-*` AI skills, `.agents/workflows/`, and update `AGENTS.md` + `.agents/rules/cuyo-standards.md`
- [x] 1.8 Add Makefile targets (`lint-symlinks`, `memory-presync`, `codegraph-*`, `mempalace-*`, `openspec-sync-dropbox`, `knowledge-sync*`), CI `symlinks` job, and `scripts-tooling.test.ts`

## 2. Phase 2 — Security and Release CLI

- [x] 2.1 Add fail-closed `scripts/run_secret_scan.py` (pinned `gitleaks 8.30.1`), `make secret-scan`, and CI `secret-scan` job
- [x] 2.2 Add `scripts/version.mjs` (`make version`, `make bump-version`) and `scripts/validate-release.mjs` (`make validate-release`)
- [x] 2.3 Add `security-release-scripts.test.ts`

## 3. Phase 3 — Playwright E2E Suite

- [ ] 3.1 Install `@playwright/test` and add `playwright.config.ts` + `make test-e2e`
- [ ] 3.2 Add `e2e/app.spec.ts` for desktop and mobile Chromium viewports
- [ ] 3.3 Add `e2e` CI job in `.github/workflows/quality.yml`

## 4. Phase 4 — Docker, Nginx, OpenObserve, and GHCR Release

- [ ] 4.1 Add opt-in `app/telemetry.ts`, wire in `app/main.tsx`, and add `app/telemetry.test.ts`
- [ ] 4.2 Add `deploy/Dockerfile`, `deploy/nginx.conf`, `deploy/nginx.conf.example`, and `deploy/image-size-budget.txt`
- [ ] 4.3 Add `deploy/otel-collector-local.yaml`, `deploy/otel-collector-prod.yaml`, `docker-compose*.yml`, and `.env.example`
- [ ] 4.4 Add stdlib deploy helpers (`ensure_env_secrets.py`, `sync_deploy_dir.py`, `validate_deploy_dir.py`, `check_observability_config.py`, `validate_image_size.py`, `validate_nginx.sh`)
- [ ] 4.5 Add Makefile deploy/monitoring targets, `docs/deployment.md`, and `deploy-tooling.test.ts`
- [ ] 4.6 Add CI jobs (`observability`, `nginx`, `docker`) and GHCR publishing in `.github/workflows/release.yml`
- [ ] 4.7 Archive `ops-quality-parity` OpenSpec change and verify Docker build + HTTP smoke test
