---
paths:
  - "src/components/**"
  - "spec/components/**"
  - "playwright/**"
  - "src/patterns/**"
---

# Rule: test-first (features.testFirst = true)

Behavior tests and stories are written from the approved contract before implementation. The `playwright-worker` skill is the workflow: one test per prop, state, keyboard binding, event, form behavior and accessibility rule, using the helpers in `playwright/helpers/`. When the contract binds keys beyond Tab and Enter, the spec also has a "screen-reader view" test. Check S1 validates the views only once `playwright/tests/<name>/__screen-reader__/` exists; until then nothing enforces this test.

Evidence is the gate (C5): record red before implementing, green after, against the same spec and test setup; `ready` requires a current green run.

- Confirm a red run fails for the **intended reason**, not a typo or a broken story.
- Do not edit tests to fit the code. If the contract was wrong, change the contract first and say so. If the spec or test setup must change, record red again against the pre-change implementation; refactor with the tests green and re-record green if the implementation changed.
