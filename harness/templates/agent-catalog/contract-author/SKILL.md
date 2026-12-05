---
name: contract-author
description: >
  Draft, resync or validate a component contract and its planning artifacts,
  keeping the API, anatomy, variants, accessibility and evidence explicit.
  Trigger: a component needs a contract, or its reference, anatomy, variant
  matrix, accessibility, API, plan or planning-gate state changed.
---

# Author a Sketchbook component contract

## When to use

Use this skill when:

- A component has no contract, or its contract needs drafting, resync or validation.
- The component's reference, anatomy, variant matrix, accessibility or API changed.
- A contract's plan or planning-gate state needs updating after a material change.

Do not use this skill for:

- Implementing the component (use `component-builder`).
- Foundational token values or token renames (use `foundations`).
- A browser behavior test suite (use `playwright-worker`).
- A structured review of unrelated code or architecture (use `review-rangers`).

This skill drafts or updates `spec/components/<name>/contract.json` and `contract.md`; it does not implement the component.

---

## Critical patterns

1. **Find the scope.** Read `harness.config.json`, the component registry, the contract schema in `spec/schemas/contract.schema.json`, and relevant decisions in `spec/decisions/DECISIONS.md`. Use an installed contract as a format example. Before adding a component, check whether an existing component covers the requested behavior. If it is genuinely new and the person asked you to draft it, add one `planned` entry to `spec/registry.json` if it is missing. Registration is not approval. Preview `npx sketchbook add "<name>" --blank --dry-run` using the registry's display name (for example, `"Status Dot"`), then scaffold it. For a prose-only correction, edit the existing contract and validate it without rerunning research.
2. **Extract evidence.** Use the project's configured design reference, existing code or supplied requirements as appropriate. For the default shadcn/ui reference, consult its docs and registry for anatomy, visual behavior and variants; do not import its implementation. Use the WAI-ARIA Authoring Practices Guide for applicable keyboard and ARIA patterns. A synced design file is an output, not the contract source. Distinguish observed behavior from assumptions.
3. **Draft both files.** Specify the API, anatomy, variants, content, states, events, interaction, accessibility, usage and realizations at the level the component needs. Use `spec/api.json` to choose canonical names; register a justified alias or extension if needed. Component tokens alias existing semantic tokens, not foundation tokens or literal values. Mark unsupported claims as proposals in prose and with `proposal: true` where the schema supports it. Record missing evidence, tokens or decisions as open questions rather than inventing values.
4. **Validate.** Check that the JSON and Markdown agree and run `npm run check`. Review the result against the sources. Where the client supports authorized delegation, use the [extractor](agents/extractor.md), [drafter](agents/drafter.md), and [validator](agents/validator.md) briefs in order, passing evidence between phases. Otherwise do the phases in order and describe validation as a self-check.
5. **Respect the gate.** For a new or redesigned component, if `features.planningGate` is enabled, complete `plan.md` with scope, file order, test plan, accessibility deviations and open questions with recommendations. Ask for explicit approval before any tests or implementation. Only the person records it, with `sketchbook approve <name> --by <name>` (or by telling you to run it with their name); never write the approval fields by hand. When C4 reports an approval that no longer holds, `sketchbook approve <name> --diff` classifies the change: mechanical carries by itself, editorial goes to the [change-triage](agents/change-triage.md) brief (a small model is enough), material goes to the person.

Report the changed contract files, sources, unresolved proposals and check results. If an approval is needed, end with that request.

---

## Decision tree

```text
Is this a prose-only correction?
  YES -> edit and validate the contract; do not rerun research.
Is a component genuinely new and requested?
  YES -> register it as planned, scaffold a blank draft, then extract evidence.
Does an existing component already cover the behavior?
  YES -> stop and say so; do not create a competing contract.
Is the change material to the API, anatomy, variants or behavior?
  YES -> run approval --diff and route it: mechanical carries, editorial triage, material to the person.
Is the planning gate on for a new or redesigned component?
  YES -> complete plan.md and ask for explicit approval before tests or implementation.
```

---

## Commands

```bash
npx sketchbook add "<name>" --blank --dry-run   # preview the scaffold (drop --dry-run to write it)
npm run check                                   # validate contracts, schemas and related checks
npm run check -- --only=C4                      # verify the planning-gate approval
sketchbook approve <name> --diff                # classify changes when approval no longer holds
sketchbook approve <name> --review --by <name>  # review pending editorial carries
sketchbook approve <name> --by <name>           # the person records approval
sketchbook help <command>                       # confirm supported options
```

Never write approval frontmatter by hand, and never approve on the person's behalf.

---

## Resources

- `agents/extractor.md`: extracts observed anatomy, behavior and variants from a configured reference.
- `agents/drafter.md`: drafts the contract pair from extracted evidence.
- `agents/validator.md`: validates the contract pair against its schema and sources.
- `agents/change-triage.md`: classifies a stale approval's changes for carries, editorial review or the person.
- `spec/schemas/contract.schema.json`: the contract format.
- `spec/api.json`: canonical API vocabulary.
- `spec/decisions/DECISIONS.md`: settled decisions and constraints.
