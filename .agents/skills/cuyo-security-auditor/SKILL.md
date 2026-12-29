---
name: cuyo-security-auditor
description: "Security and licensing auditor for cuyo-web covering gitleaks secret scanning, npm audit allow-list, upstream art exclusion, and container hardening."
license: AGPL-3.0-or-later
---

# Skill: cuyo-security-auditor

1. Run `make secret-scan` (fail-closed `gitleaks` over full history and working tree).
2. Run `make check-audit` and confirm every allow-listed advisory in `scripts/npm-audit-allowlist.json` is dev-only, justified, and unexpired.
3. Run `make check-art` to confirm no GPL-2.0 upstream spritesheets entered `dist/`.
4. Verify `deploy/otel-collector-*.yaml` contain no hardcoded credentials (`make validate-observability`).
5. Audit Docker/Nginx configs for non-root execution, `cap_drop: [ALL]`, `no-new-privileges:true`, and zero leaked secrets in client bundles.
