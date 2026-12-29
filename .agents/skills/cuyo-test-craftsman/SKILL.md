---
name: cuyo-test-craftsman
description: "Authoring and refining Vitest unit/corpus/DOM tests and Playwright E2E suites for cuyo-web."
license: AGPL-3.0-or-later
---

# Skill: cuyo-test-craftsman

1. Reproduce bugs with a failing test before implementing a fix.
2. Keep `engine/` tests in plain Node (`environment: "node"`); reserve `@vitest-environment jsdom` for DOM wiring tests.
3. Assert positions, board contents, and rendered markup — not only counts or mocks.
4. Keep coverage above floors (`engine/`: 90% stmts / 85% branches; `render/`: 80% stmts) verified by `make coverage`.
5. Cover desktop and mobile viewports in `e2e/` with Playwright (`make test-e2e`).
