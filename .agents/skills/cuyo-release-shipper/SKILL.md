---
name: cuyo-release-shipper
description: "End-to-end PR finalization and release workflow for cuyo-web with CI checks, version checks, and GHCR publishing."
license: AGPL-3.0-or-later
---

# Skill: cuyo-release-shipper

1. Verify `CUYO_AI_MODE=1 make check`, `make secret-scan`, `make lint-shell`, `make lint-symlinks`, `make check-audit`, and `make coverage`.
2. For releases, branch `release/X.Y.Z` from `main`, run `make bump-version v=X.Y.Z`, and verify `make validate-release`.
3. Only `release/*` merges trigger tagging and GHCR container publishing in `.github/workflows/release.yml`.
4. Check EVERY entry in `gh pr view <n> --json statusCheckRollup` before merging with `gh pr merge <n> --squash --delete-branch --admin`.
5. Sync knowledge after merge with `make knowledge-sync`.
