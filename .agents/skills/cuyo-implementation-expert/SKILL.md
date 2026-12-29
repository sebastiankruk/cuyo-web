---
name: cuyo-implementation-expert
description: "Implements features and fixes in cuyo-web following OpenSpec, engine boundary rules, and AGPL-3.0-or-later standards."
license: AGPL-3.0-or-later
---

# Skill: cuyo-implementation-expert

1. Create a feature branch immediately after pulling `main` (`git branch --show-current`).
2. Read the active change under `openspec/changes/<name>/` and check symbol impact with `scripts/codegraph.sh`.
3. Keep pure logic out of React components and canvas calls so it stays unit-testable in Node.
4. Add the 5-line SPDX AGPL-3.0-or-later header to every `.ts`/`.tsx` file and keep lines <= 100 columns.
5. Always run `CUYO_AI_MODE=1 make check` and targeted suites before committing with Conventional Commits.
