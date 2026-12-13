---
paths:
  - "src/components/**"
  - "spec/components/**"
  - "spec/registry.json"
---

# Rule: planning gate (features.planningGate = true)

Before writing component code, draft or update the contract and `spec/components/<name>/plan.md` (the `contract-author` skill is the source of truth for both), then **stop and ask for approval**. Write tests and code only after the person approves the plan or answers its questions; record the answers in the contract's `openQuestions` and in the plan.

Only a person approves: they run `sketchbook approve <name> --by <their name>`, or tell you to run it with their name. Never approve on your own judgment. C4 fails when approval no longer covers the current contract or plan; recorded token renames and prefix changes carry by themselves, a wording-only change follows the `contract-author` change-triage brief (`sketchbook approve <name> --diff` shows the class), and a material change goes back to the person.

The plan's frontmatter is the handoff: `stage` (plan, test, implement, review, ready), `next` and `blocker`. Keep them current; a new session resumes from them.
