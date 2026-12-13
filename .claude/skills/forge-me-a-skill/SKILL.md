---
name: forge-me-a-skill
description: >
  Create a skill, or bring an existing one in line with this repo's single
  skill standard: one folder per skill, the same frontmatter, the same body
  skeleton, and any delegated roles as briefs in the skill's own agents/
  folder. Trigger: creating a new skill or agent role, porting one from
  another repo, or auditing a shared skill catalog for consistency.
disable-model-invocation: true
metadata:
  author: sketchbook
  version: "1.0.0"
  changelog: Rendered from the shared workflow
  auto-invoke: See description
  allowed-tools: Governed by the client and user
---

# Forge Me a Skill

## When to use

Use this skill when a pattern recurs and improvising gives different
results across sessions, when this repo's convention differs from generic
practice for a technology, or when a skill is ported from another repo or
has drifted. Do not use it for something a doc or contract already covers
(link it), a one-off task, or a persistent rule with no workflow (write a
separate rule).

## Critical patterns

1. **Skills own their agents.** A role (a fresh-context critic, an
   auditor, a phase of a pipeline) is a brief in the skill's `agents/`
   folder: a person can use it directly, or an authorized client can
   delegate it with the named inputs. A brief has `name` and
   `description`, and its body states what to read, what it may do, and
   what to return. Do not choose a model, name a client's tools, or
   assume that writing a brief grants any permissions.
2. **One folder, one source of truth.** A skill is exactly
   `SKILL.md` (frontmatter + body, the only metadata file) plus at most
   `agents/`, `assets/`, `references/`, `scripts/`. Client integration
   code lives outside the portable skill; installation relationships live
   in the catalog, not in the skill.
3. **The standard is enforced, so start from the template and let the
   checks tell you the rest.** Frontmatter is `name` + a description
   ending in `Trigger:` (≤ 400 characters); the body skeleton is
   When to use → Critical patterns → Decision tree → … → Commands →
   Resources. Build from
   [`assets/SKILL-TEMPLATE.md`](assets/SKILL-TEMPLATE.md), then run
   `npm run check:skills` (check H3). It fails when the frontmatter or the
   skeleton's opening three sections or closing Commands → Resources pair
   deviate, the folder name is not lowercase-hyphens, a folder or loose
   file sits beside `SKILL.md` outside the approved folders, a link does
   not resolve, or a command is not one `sketchbook help` lists. The
   naming patterns below and the middle sections are review items.
   Shipped skills are white-label (check W1) and name only commands that
   `sketchbook help` lists — a check verifies both.
4. **Independent review needs separate reviewers.** Never claim a review
   was independent unless separate reviewers (fresh contexts or people)
   ran it.
5. **Adapters stay thin.** A client adapter does not inject instructions
   on every prompt and does not grant permissions.

## Decision tree

```text
Template, schema or example config?                -> assets/
Executable helper?                                 -> scripts/
A client-specific hook?                            -> a separate opt-in adapter
Long local reference read on demand?               -> references/
A role another agent runs (fresh context, phase)?  -> agents/<role>.md
Persistent rule with no workflow?                  -> a catalog rule
Already covered by a doc or contract?              -> link it, don't copy it
```

When not to create a skill at all: a doc or contract already covers it
(link, don't copy); it happens once; or it is a persistent rule with no
workflow. Naming: `{technology}` (web-components-best-practices),
`{action}-{target}` (contract-author), `{target}-{role}` (a11y-checker),
`{area}` (foundations).

## Commands

```bash
npm run check:skills   # standalone per-skill audit (same rules as check H3)
npm run check          # includes H1 for rendered skills and H3 for canonical catalog skills
```

## Resources

- [`assets/SKILL-TEMPLATE.md`](assets/SKILL-TEMPLATE.md): the starting file.
- `agent:contract-author/drafter`: a multi-phase pipeline brief.
- `agent:foundations/foundations-critic`: a fresh-context review brief.
- `scripts/check-skills.mjs` at the repository root (source checkout only): the per-skill audit behind `npm run check:skills` and check H3.
