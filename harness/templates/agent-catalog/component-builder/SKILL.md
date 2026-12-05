---
name: component-builder
description: >
  Implement a Sketchbook Web Component from its approved contract, following
  the project's planning, test-first, token, accessibility and parity
  requirements. Trigger: implementation after the planning gate, a component
  build, parity review, promotion request, or a contract-approved component
  edit.
---

# Build a Sketchbook component

## When to use

Use this skill when:

- A component's contract and plan are approved and it needs implementation.
- The person asks to build, implement, edit, review or promote a catalog component.
- Component tests, stories or realizations need to stay in step with an approved contract.

Do not use this skill for:

- Drafting or changing the contract itself (use `contract-author`).
- A structured multi-perspective review of code, contracts or architecture (use `review-rangers`).
- The separate accessibility audit before stable (use `a11y-checker`).
- Hand-editing generated outputs.

---

## Critical patterns

1. **Validate the inputs.** Read `harness.config.json`, the component's contract pair and `plan.md`, the API vocabulary and relevant decisions. If the contract is missing or has blocking questions, use `contract-author` and stop. If `features.planningGate` is on, verify the approval before writing tests, stories or implementation: `npm run check -- --only=C4` must pass and the plan's frontmatter must have a `stage` past `plan`. Do not infer approval. Resume from the frontmatter's `stage`, `next` and `blocker`. Use existing components, helpers and tests as examples; ask before expanding scope into shared infrastructure or adding dependencies.
2. **Write the story and behavior spec from the contract.** When `features.testFirst` is on, run `sketchbook evidence red <name>` before implementing. Confirm failure for the intended behavior, not a broken fixture. Cover relevant props, variants, states, events, keyboard behavior, focus, accessible names and form behavior. Use the project's Playwright helpers and axe checks; check the screen-reader view for composite keyboard interactions. Don't rewrite passing criteria simply to match implementation.
3. **Implement the approved contract.** Follow the configured Web Component conventions: use native controls and the existing form mixins or focus controllers where applicable. Use one custom element per TypeScript file, declare compound parts in the contract, and use component tokens in SCSS. Alias component tokens to semantic tokens; add approved missing semantic tokens at the proper layer and declare applicable contrast pairs. Rebuild generated styles and exports with `npm run generate`; never edit generated outputs. Log any accessibility-driven deviation in the contract instead of silently changing the API or behavior.
4. **Verify.** With test-first on, record `sketchbook evidence green <name>` using the same spec and test setup as red. Never write `evidence.json` yourself. Run `npm run check`, typechecking, lint and the relevant browser specs. Run broader gates when the change calls for them and report blocked or skipped checks. If the contract is wrong, fix it first and get approval for any material scope change.
5. **Review before beta.** Compare implementation to the contract: files, tags, props, events, parts, slots, states, tokens, keyboard/accessibility behavior and spec coverage. Use the [parity review brief](agents/parity-auditor.md) with a separate reviewer when available and authorized; otherwise report the parity review as pending and identify any self-checks performed. With test-first on, run `sketchbook evidence ready <name>` after review. Record coverage and drift under web realizations; promote only after the required checks and review pass. Keep contract and registry statuses in sync. Stable requires the separate accessibility audit. In the Sketchbook source checkout, verify the catalog, public demos and configured design outputs using the maintainer workflow; installed projects follow their own documentation and design configuration.

For form controls, use `src/mixins/form-associated.ts` and `src/mixins/native-control.ts` with an existing input as a reference. Verify implicit submission, reset and validity; an error prop must set `customError` validity, and ARIA ID references do not cross shadow roots. For roving keyboard focus, start with `src/controllers/roving-focus.ts`. For stories, use the contract helpers in `src/stories/contract.ts` where applicable. Check `spec/decisions/DECISIONS.md` for the rationale and project-specific exceptions.

Report the checks actually run, any observed test-first failure, drift, token changes, review status and remaining work. Do not commit or publish unless asked.

---

## Decision tree

```text
Contract missing, has blockers, or planning gate not approved?
  YES -> use `contract-author`; do not start tests or implementation.
Tests or stories needed?
  YES -> record red from the approved contract, then implement, then record green.
Change needs new semantic tokens or foundations?
  YES -> follow the token layering, declare contrast pairs, and record the decision.
Independent review available?
  YES -> run the parity review brief.
  NO  -> report the parity review as pending; do not call a self-check an audit.
Ready to promote?
  YES -> run the required checks and review first; stable also needs the a11y audit.
```

---

## Shared task board (opt-in pilot)

When the person asks for a shared task board for a new composite component or substantial edit, use the [task board template](assets/task-board.md). Keep it outside the tracked component files and leave the existing workflow unchanged. The board tracks ownership, blockers and evidence links. It does not prove approval, test results, or readiness. Skip the board for routine work.

---

## Commands

```bash
npm run check -- --only=C4            # planning-gate approval
sketchbook evidence red <name>        # first failing behavior test (test-first)
sketchbook evidence green <name>      # the same spec passing after implementation
sketchbook evidence ready <name>      # readiness after review (test-first)
npm run generate                      # rebuild generated styles, barrel and tokens outputs
npm run check                         # deterministic checks
npm run test:component -- tests/<name> # focus the browser run on one component
npm run typecheck                     # type-level verification
```

Use `sketchbook help <command>` when unsure of an option. Never write `evidence.json` or generated outputs by hand.

---

## Resources

- `agents/parity-auditor.md`: fresh-context parity review of implementation against the contract.
- `assets/task-board.md`: the opt-in shared task-board template.
- `src/mixins/form-associated.ts` and `src/mixins/native-control.ts`: form-control mixins.
- `src/controllers/roving-focus.ts`: roving keyboard focus.
- `src/stories/contract.ts`: contract story helpers.
- `spec/decisions/DECISIONS.md`: settled decisions and project-specific exceptions.
