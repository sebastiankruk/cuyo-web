# Workflow: Implementator

Role: `cuyo-implementation-expert`.

1. Read the active OpenSpec change under `openspec/changes/<name>/` and `.agents/rules/cuyo-standards.md`.
2. Navigate symbols using `scripts/codegraph.sh` (`query`, `node`, `impact`).
3. Implement edits with SPDX AGPL-3.0-or-later headers and keep engine pure Node.
4. Run `CUYO_AI_MODE=1 make check`, `make secret-scan`, and targeted test suites.
5. Update `tasks.md` checkboxes and commit using Conventional Commits.
