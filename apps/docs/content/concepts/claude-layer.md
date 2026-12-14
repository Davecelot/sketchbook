---
title: "Claude Code"
description: "Set up Claude Code to use your project’s workflows and edit guards."
order: 50
---

Choose the `claude` agent profile when you want Claude Code to discover Sketchbook skills, run slash commands, or guard edits. To install an individual workflow without those integrations, [choose a skill](/harness/skills/). To enable the native integration, follow the [activation steps](#install-it).

- **Slash commands** start a workflow. The available commands include `/start`, `/init`, `/tour`, `/foundations`, `/import-tokens`, `/roast-foundations`, `/kits`, `/add`, `/check`, `/explain`, `/sync`, `/swap`. They live in `.claude/commands/`.
- **Skills** in `.claude/skills/<skill>/` use the same catalog content as other clients. The `contract-author` and `component-builder` wrappers point directly to the installed `.agents/skills/` files.
- **Briefs** describe roles for subagents and live with the relevant skill in `.claude/skills/<skill>/agents/`.
- **Rules** describe project requirements such as contract-first and test-first. Rules with `paths:` load for matching files.
- **Hooks** in `.claude/settings.json` run scripts on events. Two guards block Claude's edits to generated outputs and to accepted decision records. The hammock hooks inject the decision ladder once per session, track the mode, and audit component edits; they advise and never block an edit (see [Hooks and modes](#hooks-and-modes)). Each hook is TypeScript compiled to `.mjs` and runs through `.claude/hooks/run.mjs`; in a fresh clone of Sketchbook the first hook builds them once. If a guard's script is missing, the guard blocks the edit and names the fix.

## Skills

- `onboarding`: choose a starting point
- `foundations`: create, change, import or roast foundations
- `contract-author`: draft a component contract
- `component-builder`: build from a contract, test-first
- `kits`: add template kits
- `design-figma`: sync to the Figma file
- `a11y-checker`: check WCAG 2.2 AA
- `playwright-worker`: test in a real browser
- `review-rangers`: multi-perspective review
- `web-components-best-practices`: write native Web Components
- `design-refiner`: refine new or existing UI against unconsidered defaults
- `hammock`: think before coding, review for extra complexity
- `security-guardian`: advisory checks for secrets, `npm audit`, lockfile integrity and sensitive files; reports GO or REVIEW NEEDED and never blocks
- `forge-me-a-skill`: write a skill that follows the repo standard. Optional: `sketchbook init --with forge`

## Hooks and modes

| Event | Hook | Effect |
| --- | --- | --- |
| SessionStart, UserPromptSubmit, SubagentStart | hammock | Injects the ladder card once, tracks the mode, briefs subagents |
| PreToolUse (Edit, Write, MultiEdit) | `guard-generated`, `guard-decisions` | Block edits to generated files and accepted decisions, and name the source to change |
| PreToolUse (Edit, Write, MultiEdit) | hammock gate | Marks a component edit as owing an audit; never blocks |
| PostToolUse | hammock audit | Runs the audit right after the edit |
| PostToolUse (Edit, Write, MultiEdit) | `page-outline` | A written `.html` page that uses `sb-*` elements needs an `<h1>` and a `<main>`; on a miss it tells the agent the fix (decision SB-0117 in `spec/decisions/DECISIONS.md`). A static check, not axe |
| Stop | hammock stop gate | Safety net if an audit is still owed |

Switch Hammock mode for the session with `/hammock <mode>`, or set a [project default](/harness/#hammock-configuration). Choose `lite`, `full`, `ultra`, or `off`. If you haven’t set a preference, Hammock uses `full`. Use `off` to skip the decision ladder; required checks still apply.

## Install it

Run `sketchbook init --agent claude` when creating a project or from an existing Sketchbook project. The command stages the layer in `move-to-.claude/` for activation. Open Claude Code in the design-system folder and ask it to install the staged files.

```text
Install the Claude layer from move-to-.claude/ (follow move-to-.claude/INSTALL.md).
```

Claude copies the files, merges the hook settings, runs `check --only H1` and `doctor`, then removes the staged copy after verification. H1 checks the installed files and context budget (`harness.config.json` `contextBudget`; decision SB-0114 in `spec/decisions/DECISIONS.md`). Confirm discovery and hook activation in the client.

> **Warning** Claude Code reads settings and hooks only from the folder where a session starts. If the design system is a folder inside an app, start Claude Code in that folder.

## Next steps

- [Rules reference](/reference/rules/)
- [Adopt in an app](/guides/adopt-in-app/)
- [Checks](/concepts/checks/)

Source of truth: `harness/templates/agent-catalog/`, `harness/templates/claude-catalog-metadata.json`, `.claude/settings.json`, `harness/checks/h1-claude-layer.mts`, `harness/checks/h3-skill-catalog.mts`
