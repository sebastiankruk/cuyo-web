---
name: cuyo-mempalace
description: "Cuyo-specific MemPalace indexer and search wrapper strictly isolated to --wing cuyo."
license: AGPL-3.0-or-later
---

# Skill: cuyo-mempalace

All operations are strictly scoped to `--wing cuyo` so `cuyo-web` never collides
with `iqoqo`, `paiku`, or other projects sharing `~/.mempalace`.

## Commands

| Command | Action |
| --- | --- |
| `make mempalace-status` | Inspect palace status for `--wing cuyo` |
| `make mempalace-index` | Run fingerprint-cached scoped mining (`ARGS=--dry-run` or `ARGS=--force`) |
| `python3 .agents/skills/cuyo-mempalace/scripts/scan_scope.py` | Regenerate `.cuyo-mempalace/scope_manifest.json` |
| `python3 .agents/skills/cuyo-mempalace/scripts/run_mine.py --dry-run` | Verify mining plan without mutating the palace |
| `mempalace search "<keywords>" --wing cuyo` | Query Cuyo architectural history |

Never run full mining automatically at the end of interactive sessions.
Post-session sync is limited to `make knowledge-sync`.
