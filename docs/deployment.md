# Deployment and Observability

`cuyo-web` runs as a pure static React SPA inside a hardened unprivileged Nginx
container (`nginxinc/nginx-unprivileged:1.27-alpine`, port `8080`), with optional
OpenObserve + OpenTelemetry Collector observability.

## Environments and Non-Colliding Ports

| Environment | Hostname | Dir / Mode | Local Ports |
| --- | --- | --- | --- |
| Local dev | `dev.example.com` (via `.env.local`) | `make dev` (Vite HMR) | `127.0.0.1:5173` |
| Preview | `preview.example.com` | `/opt/preview.cuyo` (`docker-compose.prebuilt.yml`) | `127.0.0.1:8086` |
| Production | `cuyo.example.com` | GHCR prebuilt image (`docker-compose.prebuilt.yml`) | `127.0.0.1:8086` |
| OpenObserve | local only | `docker-compose.monitoring.yml` | `127.0.0.1:5086` |
| OTel gRPC / HTTP | local only | `docker-compose.monitoring.yml` | `127.0.0.1:4337` / `4338` |

These ports avoid colliding with `iqoqo` (`5080`, `4317`, `4318`) and `paiku`
(`8085`, `5085`, `4327`, `4328`).

## Local Preview and Monitoring

```sh
make preview-up        # build local preview image, sync /opt/preview.cuyo, start web + monitoring
make deploy-verify     # confirm required files and .env 0600 permissions
make status            # inspect container status
make preview-down      # stop preview stack
```

To run only the monitoring stack (OpenObserve + OTel Collector):

```sh
make ensure-secrets
make monitoring-start
make monitoring-stop
```

## Telemetry Design

- **Client telemetry (`app/telemetry.ts`)** is disabled by default
  (`VITE_OTEL_ENABLED=false`). Release container builds set
  `VITE_OTEL_ENABLED=true`.
- Events (`window.error`, `window.unhandledrejection`, `page.load`) are sent to
  same-origin `/otel/v1/logs`, proxied by Nginx to `otel-collector:4318`. No
  credentials are embedded in browser code.
- If monitoring is stopped, Nginx intercepts `502`/`503`/`504` on `/otel/` and
  returns `204` so gameplay continues unaffected.
- Nginx writes structured JSON access logs (`cuyo_json`) to both stdout and
  `/var/log/cuyo/access.json.log`, ingested by the collector's `filelog/nginx`
  receiver.

## TLS Behind Cloudflare Tunnel

`deploy/nginx.conf` serves plain HTTP on port `8080` and deliberately never
redirects HTTP to HTTPS, avoiding redirect loops when Cloudflare Tunnel
terminates TLS.

## GHCR Releases

Merging a `release/X.Y.Z` branch into `main` triggers
`.github/workflows/release.yml`, which validates the release branch, enforces
`deploy/image-size-budget.txt`, and publishes:

- `ghcr.io/<owner>/cuyo-web:<version>`
- `ghcr.io/<owner>/cuyo-web:latest`

## Database Note

`cuyo-web` currently stores player progress in browser `localStorage` and has no
backend database, so no database cloning script (`clone.sh`) is included.
