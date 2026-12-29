---
name: cuyo-codegraph
description: "Cuyo-specific CodeGraph CLI wrapper for AST symbol search, caller/callee tracing, impact analysis, and test discovery."
license: AGPL-3.0-or-later
---

# Skill: cuyo-codegraph

Invoke via `scripts/codegraph.sh <args>` (prefers `.venv/bin/codegraph`, falls back to `PATH`).
Always query CodeGraph before broad `grep` across `engine/`, `render/`, `app/`, or `levels-src/`.

## Commands

| Command | Purpose |
| --- | --- |
| `scripts/codegraph.sh sync` | Incremental AST sync (`make codegraph-sync`) |
| `scripts/codegraph.sh index` | Full AST index rebuild (`make codegraph-index`) |
| `scripts/codegraph.sh status` | Symbol counts and stats (`make codegraph-status`) |
| `scripts/codegraph.sh query "<term>"` | Search functions, classes, types, components |
| `scripts/codegraph.sh node <Symbol>` | Inspect definition and neighbors |
| `scripts/codegraph.sh impact <Symbol>` | Blast radius analysis before refactors |
| `scripts/codegraph.sh callers <Symbol>` | Upstream callers |
| `scripts/codegraph.sh callees <Symbol>` | Downstream callees |
| `scripts/codegraph.sh affected <files...>` | Identify impacted test files |
