---
name: cuyo-ai-tools-harmonizer
description: "Synchronizes context, rules, canonical symlinks, and knowledge tooling across Antigravity, OpenCode, Copilot, Gemini, and Claude in cuyo-web."
license: AGPL-3.0-or-later
---

# Skill: cuyo-ai-tools-harmonizer

1. Keep `.agents/` as the single source of truth; never duplicate skills or workflows into tool-specific directories.
2. Run `python3 scripts/check_symlinks.py` (`make lint-symlinks`) to verify all relative symlinks.
3. Update `AGENTS.md` and `.agents/rules/cuyo-standards.md` when architecture, commands, or CI gates change.
4. Mirror `openspec/` via `make openspec-sync-dropbox` and run `make knowledge-sync` at session close.
