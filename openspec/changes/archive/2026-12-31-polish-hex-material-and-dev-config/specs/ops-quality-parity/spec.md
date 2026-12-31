## MODIFIED Requirements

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
