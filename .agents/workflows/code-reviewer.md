# Workflow: Code Reviewer

Role: `cuyo-code-reviewer`.

1. Inspect `git diff main...HEAD` against engine boundary, rule fidelity, licensing, formatting ratchet, and test wiring.
2. Verify SPDX AGPL-3.0-or-later headers and zero new lines > 100 columns under `engine/`, `render/`, `app/`, `levels-src/`.
3. Verify tests cover positions, DOM output, and module wiring — not only isolated helpers.
4. Report actionable findings ordered by severity.
