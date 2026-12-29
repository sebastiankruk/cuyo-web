## Context

`cuyo-web` is a static React 19 + Vite 8 + TypeScript 6 single-page app whose
simulation (`engine/`) runs in plain Node. Unlike `iqoqo` and `paiku`, it has no
Python virtualenv, no server backend, and no PostgreSQL database. All new
automation scripts therefore use either Node stdlib (`.mjs`) or Python 3 stdlib
only (`.py` reading `.json` configs rather than YAML).

## Decisions

1. **Static SPA in unprivileged Nginx (`deploy/Dockerfile`, `deploy/nginx.conf`)**:
   - Multi-stage build: `node:22-alpine` builds `dist/` and runs
     `scripts/check-no-upstream-art.sh`; runtime uses
     `nginxinc/nginx-unprivileged:1.27-alpine` on port `8080` behind Cloudflare
     Tunnel (never redirecting HTTP to HTTPS).
   - Hardened Compose defaults: `cap_drop: [ALL]`,
     `security_opt: [no-new-privileges:true]`, `read_only: true`, tmpfs mounts,
     and shared `nginx_logs` volume for structured JSON access logs.
2. **Non-colliding host ports & directories**:
   - Local Vite dev stays on `127.0.0.1:5173` (`dev-cuyo.kruk.me`).
   - Docker preview deploys to `/opt/preview.cuyo` on `127.0.0.1:8086`.
   - OpenObserve listens on `127.0.0.1:5086`, OTel Collector gRPC/HTTP on
     `127.0.0.1:4337` and `127.0.0.1:4338`.
3. **Observability without leaking secrets**:
   - `app/telemetry.ts` is disabled by default (`VITE_OTEL_ENABLED !== "true"`).
     When enabled (preview/prod builds), it posts OTLP/HTTP JSON logs to
     same-origin `/otel/v1/logs`, proxied by Nginx to `otel-collector:4318`.
   - Nginx intercepts `502`/`503`/`504` on `/otel/` and returns `204` so the app
     runs normally when monitoring is stopped.
   - OTel Collector configs reference `${env:OPENOBSERVE_BASIC_AUTH}` only,
     verified by `scripts/check_observability_config.py`.
4. **Isolated memory tooling**:
   - CodeGraph is invoked via `scripts/codegraph.sh`.
   - MemPalace is strictly pinned to `--wing cuyo` and reads
     `.cuyo-mempalace-scope.json`. Full mining runs only manually or via
     `make knowledge-sync-full`, never automatically at session end.
   - `scripts/sync_agy_memory.sh` redacts credentials using 14 regex patterns
     and fails closed on probe failure.
5. **Fail-closed security & release gates**:
   - `scripts/run_secret_scan.py` pins `gitleaks 8.30.1` and scans both full git
     history and the working tree.
   - `scripts/version.mjs` and `scripts/validate-release.mjs` keep
     `package.json`, `package-lock.json`, and `CHANGELOG.md` synchronized.
   - `.github/workflows/release.yml` validates release branch provenance and
     publishes `ghcr.io/<owner>/cuyo-web:<version>` and `:latest` after passing
     `scripts/validate_image_size.py`.
6. **Phased delivery**:
   - Four sequential pull requests (one per phase), keeping every merge green
     on CI before moving on.
