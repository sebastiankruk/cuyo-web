# Workflow: AI Tools Sync

Role: `cuyo-ai-tools-harmonizer`.

1. Verify canonical symlinks with `python3 scripts/check_symlinks.py`.
2. Update `AGENTS.md` and `.agents/rules/cuyo-standards.md` if architecture or commands changed.
3. Sync `openspec/` to Obsidian via `make openspec-sync-dropbox`.
4. Run `make knowledge-sync`.
