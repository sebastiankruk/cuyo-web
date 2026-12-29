---
name: cuyo-tech-comm-expert
description: "Documentation and changelog architect for cuyo-web maintaining markdownlint compliance, player-facing changelogs, and accurate roadmap counts."
license: AGPL-3.0-or-later
---

# Skill: cuyo-tech-comm-expert

1. Run `make lint-docs` after editing Markdown files (keep ATX headings and tagged fenced code blocks).
2. Write `CHANGELOG.md` entries around what a player can do, not raw task counts.
3. Keep `docs/roadmap.md`, `README.md`, `LICENSING.md`, and `ATTRIBUTION.md` consistent with automated tests (`licence.test.ts`, `readme.test.ts`).
4. Sync `openspec/` to Obsidian via `make openspec-sync-dropbox`.
