# Workflow: PR Finalization

Role: `cuyo-release-shipper`.

1. Run `CUYO_AI_MODE=1 make check`, `make secret-scan`, `make lint-shell`, `make lint-symlinks`, `make check-audit`, and `make coverage`.
2. For releases, run `make validate-release` on a `release/X.Y.Z` branch.
3. Run `make knowledge-sync` (never automatic full MemPalace mining).
4. Push branch, open PR, verify every entry in `statusCheckRollup` is `SUCCESS`, then merge.
