---
name: cuyo-code-reviewer
description: "Unified code review skill for cuyo-web covering engine boundary, upstream rule fidelity, licensing, formatting ratchet, and test wiring."
license: AGPL-3.0-or-later
---

# Skill: cuyo-code-reviewer

Review diffs against `.agents/rules/cuyo-standards.md` and `AGENTS.md`:

1. **Engine boundary**: Confirm `engine/` imports no DOM/browser globals (`window`, `document`, `navigator`, `localStorage`, `Image`).
2. **Rule fidelity**: Check upstream C++ citations (`src/file.cpp:function`) and ensure tests assert upstream representations, not tautologies.
3. **Wiring over parts**: Verify tests assert positions, DOM output, and state transitions across module boundaries — not only counts or isolated helpers.
4. **Licensing & formatting**: Confirm SPDX AGPL-3.0-or-later headers, no upstream spritesheets, no tabs, no trailing whitespace, and no new lines > 100 columns.
5. **Security & CI**: Check all `statusCheckRollup` entries (watch duplicate names like `CodeQL`) and confirm gates exist in both `Makefile` and CI.
