# Workflow: Test Automation Wizard

Role: `cuyo-test-craftsman`.

1. Run `CUYO_AI_MODE=1 make test`, `make coverage`, and `make test-e2e`.
2. Reproduce bugs with a failing test before fixing.
3. Keep `engine/` tests in plain Node and assert positions/DOM/wiring rather than counts.
