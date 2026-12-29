---
title: "Contracts"
description: "Write down what a component promises, then build and check it against that agreement."
order: 30
---

Use the contract to agree on the API, token roles, and accessibility behavior before you build. Find the contract and its implementation plan under `spec/components/<name>/`.

| File | Holds |
| --- | --- |
| `contract.json` | Machine-readable spec: props, events, states, accessibility, preview `examples`, and the component tokens in `tokens` |
| `contract.md` | The same spec for people |
| `plan.md` | Scope, files, tokens, accessibility approach, test plan, risks, open questions |

No implementation is added without a `contract.json` that passes `sketchbook check`. The component tokens it declares are the only token variables the component's CSS may use — plus its own private `--_*` properties. The full field list is in [Contract format](/reference/contract-format/).

When the code and written behavior disagree, start by checking the contract.

<!-- illustration: contract | One contract defines the component and gives the checks a baseline. -->

## Lifecycle

`spec/registry.json` gives every component a status: `planned`, `draft`, `wip`, `beta`, `stable`, `deprecated` or `code-only`.

The evidence each status needs is in [Lifecycle statuses](/reference/contract-format/#lifecycle-statuses). A person promotes a component with `sketchbook promote <name> --to <status> --by "<name>"`, which records the accepted lifecycle decision and moves the contract and registry statuses together; R1 fails when the evidence behind a status is missing.

## Workflow

Use the shared `contract-author` and `component-builder` skills when working with an agent. If your client doesn't load skills natively, it can read their `SKILL.md` files under `.agents/skills/`. The workflow below also works without an agent. See [Agent compatibility](/concepts/agent-compatibility/) for installation and discovery.

1. Preview the scaffold, then run the same command without `--dry-run`. `--blank` registers the name as `planned`.

   ```terminal
   sketchbook add "<Name>" --blank --dry-run
   sketchbook add "<Name>" --blank
   ```

2. Fill `contract.json` and `contract.md` from the project's design and applicable accessibility references. Mark unconfirmed details as proposals, using `"proposal": true` where the schema supports it.
3. Run the checks until they pass.

   ```terminal
   sketchbook check
   ```

4. If the planning gate is on, complete `plan.md` and record answers to open questions in the contract and plan. Have the approving person run `sketchbook approve <name> --by <name>` before you write tests or implementation.
5. If test-first is on, write the story and behavior spec. Use the [step-by-step component guide](/guides/add-component/#design-a-new-component) to record failing and passing test runs, then verify and review before you promote the component.

The gates are described in [Checks](/concepts/checks/). Claude Code's `/add <Name>` is a native entry point for scaffolding and contract planning, not a prerequisite.

Design output is optional (decision SB-0127 in `spec/decisions/DECISIONS.md`): a component with no design realization simply has no design output materialized, and absence never blocks a status. `realizations.design.status: "out-of-scope"` is deprecated but still parses; it authorizes nothing (see [Contract format](/reference/contract-format/)).

## Next steps

- [Add a component](/guides/add-component/)
- [Checks](/concepts/checks/)
- [Contract format](/reference/contract-format/)
- [API vocabulary](/concepts/api-vocabulary/): the names a contract may use

Source of truth: `harness.config.json`, `spec/schemas/contract.schema.json`, `spec/schemas/registry.schema.json`, `harness/checks/r1-registry.mts`, `.agents/skills/contract-author/SKILL.md`, `.agents/skills/component-builder/SKILL.md`
