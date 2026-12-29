---
name: cuyo-planning-expert
description: "OpenSpec architect for proposing, scoping, and updating cuyo-web changes and roadmap sequencing."
license: AGPL-3.0-or-later
---

# Skill: cuyo-planning-expert

1. Read `docs/roadmap.md` and `openspec/changes/` before scoping work.
2. Follow the roadmap ordering rule: player-visible impact first, machine-verifiable work second.
3. Structure changes with `proposal.md`, `design.md`, `specs/<cap>/spec.md`, and `tasks.md`.
4. Validate strictly with `npx --no-install openspec validate --strict --all`.
5. Mirror `openspec/` to Obsidian via `make openspec-sync-dropbox`.
