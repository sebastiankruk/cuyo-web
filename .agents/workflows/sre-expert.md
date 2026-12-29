# Workflow: SRE Expert

1. Inspect container health (`make status`), logs, and OpenObserve telemetry (`http://127.0.0.1:5086`).
2. Run `make deploy-validate`, `make validate-nginx`, and `make validate-observability`.
3. Verify `make docker-build` stays within `deploy/image-size-budget.txt`.
