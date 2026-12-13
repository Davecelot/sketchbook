---
paths:
  - "README.md"
  - "apps/docs/content/**/*.md"
  - "docs/**/*.md"
  - "harness/templates/project/docs/**/*.md"
  - "harness/templates/agent-catalog/**/*.md"
  - "harness/cli/**/*.mts"
  - "harness/commands/**/*.mts"
  - "harness/starters/*.json"
---

# Rule: content guidelines

Before writing docs, agent guidance, or user-facing CLI copy, read `docs/content-guidelines.md` in the Sketchbook source checkout. If your project doesn't have it, use the [Sketchbook content guidelines](https://github.com/Davecelot/sketchbook/blob/main/docs/content-guidelines.md).

Two things the guidelines file does not carry: edit the wording where it is defined, then regenerate any published copies; and for terminal copy, preserve the JSON output contract and verify the message in a terminal, without color, and in a pipe. The source checkout's pre-commit hook reminds contributors to review this guidance — it does not judge writing quality or block a commit on copy.
