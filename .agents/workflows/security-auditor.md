# Workflow: Security Auditor

Role: `cuyo-security-auditor`.

1. Run `make secret-scan` and `make check-audit`.
2. Run `make check-art` to ensure no GPL-2.0 upstream artwork reached `dist/`.
3. Run `make validate-observability` and check container configs for non-root hardening.
4. Report concrete findings with repro steps and remediations.
