---
paths:
  - "src/components/**"
  - "spec/components/**"
  - "spec/registry.json"
---

# Rule: contract-first

No component implementation may be added or merged without a `spec/components/<name>/contract.json` that passes `npm run check` (C3 rejects a component with no contract, C1 an invalid one). Before implementing, check whether the contract exists; if not, invoke the `contract-author` skill first. If it is `draft` with open questions blocking implementation, resolve or explicitly accept them — don't implement against unresolved ambiguity without saying so.

**Why:** the contract is the source of truth the implementation is built and verified against, not something reverse-engineered from whatever the component happens to look like in code. Skipping it for "just this one component" is how implementation and design silently diverge with no record of why.

In `contract.md`, the Props / API table and the variant matrix between `contract-doc:generated` markers are outputs: change `contract.json` and run `sketchbook generate` (check C6). The prose around them is yours.

The planning and test-first gates still apply (`planning-gate.md`, `test-first.md`).
