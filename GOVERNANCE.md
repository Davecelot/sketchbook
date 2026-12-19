# Governance

Sketchbook is a white-label, contract-first design-system harness. The default library is a starting point that a team can edit or replace.

## Project identity

- Sketchbook ships a CLI, a reference Web Components library, and starters that a team can adapt to its own brand.
- A team owns its brand config, semantic tokens, component contracts, and decision log. The harness generates outputs and runs checks from those sources.

## Decision principles

1. **The spec is the source.** Edit the source that owns a change. Rebuild generated outputs instead of editing them by hand.
2. **Contract before code.** A contract states the API, tokens, and accessibility for a component before implementation.
3. **Tokens go through the harness.** Change foundations in `brand.config.json`, semantic tokens in their sources, and component tokens in the contract. Rebuild the generated outputs.
4. **Accessibility targets WCAG 2.2 AA.** Contracts target WCAG 2.2 AA. Browser tests and accessibility audits cover different parts of that work.
5. **White-label by design.** A team can change its foundations, rename the element prefix, or replace the default library and keep the harness.

## Component lifecycle

`spec/registry.json` is the single index of components and their lifecycle status. Check R1 checks each status against its gate. Component API names come from `spec/api.json`.

- `planned`: needs nothing under R1.
- `draft`: needs a valid contract.
- `wip`: needs a valid contract.
- `beta`: needs an accepted lifecycle decision, a coded realization and behavior spec whose files exist, and a current recorded green run.
- `stable`: meets the beta requirements and has every declared coverage entry matched by a recorded passing test.
- `deprecated`: needs only an accepted decision.
- `code-only`: R1 treats it as beta-equivalent.

R1 authorizes `beta`, `stable`, and `code-only` through exactly one current accepted lifecycle decision per component, cited in the contract and naming an approver. The decision carries a contract digest. R1 also requires C3 parity.

## Decision log

Material decisions are recorded in `spec/decisions/DECISIONS.md`, newest first. Accepted decisions are read-only. Change an accepted decision by adding a new entry that supersedes it.

## Contribution maturity

New component work follows the contract, plan, approval, tests-first, and evidence flow in [README.md](./README.md) and [`harness/templates/project/AGENT-WORKFLOWS.md`](./harness/templates/project/AGENT-WORKFLOWS.md) (linked from [CONTRIBUTING.md](./CONTRIBUTING.md)):

1. **Contract.** Write `contract.json` and `contract.md`. Run `npm run check`.
2. **Plan.** Write `plan.md` with scope, files, tokens, accessibility approach, test plan, and open questions.
3. **Approval.** A person reviews the contract and plan and records approval with `npm run sketchbook -- approve <name> --by <person>`.
4. **Tests first.** Write stories and a behavior spec from the contract. Run `npm run sketchbook -- evidence red <name>` and confirm the tests fail for the intended reason.
5. **Implement.** Write the smallest code that passes, using only the component's own tokens.
6. **Verify and review.** Record `npm run sketchbook -- evidence green <name>` with the same spec and test setup. Run checks and typecheck, review the component, then run `npm run sketchbook -- evidence ready <name>` before it moves to `beta`.

## Release governance

Run `npm run verify:release` from a clean tree before you tag or publish. It covers `npm run verify`, the harness typecheck, starter reference sync, OpenCode plugin baselines and tests, and docs-site browser tests.

GitHub Releases is the source of truth for release notes. After the GitHub release and the matching npm package version are both public, sync the changelog snapshot. The next docs deployment picks up the change.

The OpenCode plugin ships on its own schedule after the CLI it was built against. Dependency updates are separate by risk. Local gates stay the norm under SB-0120. The dependency-audit workflow is the hosted exception in SB-0173; any other hosted CI needs a new decision.

## Community conduct

See [Code of Conduct](./CODE_OF_CONDUCT.md).
