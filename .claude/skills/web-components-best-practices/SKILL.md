---
name: web-components-best-practices
description: >
  Composition and performance guidance for native Web Components: slots over
  boolean props, shared controllers, re-render and bundle cost by impact.
  Trigger: before writing a new custom element, reviewing or refactoring Web
  Components code, or a question about Shadow DOM composition, slotting or
  shared state.
metadata:
  author: sketchbook
  version: "1.0.0"
  changelog: Rendered from the shared workflow
  auto-invoke: See description
  allowed-tools: Governed by the client and user
---

# Web Components Best Practices

A ranked list so effort goes where it matters: a CRITICAL waterfall or
bundle-size problem beats a dozen LOW micro-optimizations. The platform
contracts (constructor restrictions, `observedAttributes`, reflection)
are satisfied by Lit — read the [Lit reactive property
docs](https://lit.dev/docs/components/properties/) and
[MDN custom elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components)
when you need the underlying rules; this skill only records what this
repo does beyond them.

## When to use

- Writing, reviewing or refactoring a custom element's source or its public API.
- Investigating a reported performance issue in a page using these components.

Do not use this skill for:

- Replacing `rule:contract-first`: a new component still needs its contract
  before implementation.

## Critical patterns

1. **Lit, not vanilla.** Every component (`src/components/<name>`) extends
   `LitElement` and declares `@property({ reflect: true })`; never touch
   `observedAttributes` or `attributeChangedCallback` by hand. If a
   lifecycle rule seems to apply, check whether Lit already handles it
   before writing manual code.
2. **API surface is attributes + properties + events + slots — nothing
   else.** Public API lives in `spec/components/<name>/contract.json` and
   must already be there when implementation starts.
3. **The public styling API is `::part()` plus CSS custom properties.**
   `--sb-<component>-*` component variables are the override hook; they
   alias semantic tokens, never foundation tokens or literals.
4. **Accessibility and focus cross the shadow boundary — no delegation for
   free.** See `rule:form-associated-controls`, `src/mixins/native-control.ts`
   (which syncs `:state(focus-visible)`), and the `a11y-checker` skill for
   the aria-forwarding pattern.
5. **Composition over configuration.** Explicit `variant` attributes and
   named slots instead of boolean-flag proliferation; shared state lives in
   a controller object, not cross-element event listeners. Reuse
   `src/controllers/roving-focus.ts` before writing a new focus controller.
6. **Performance priority: async waterfalls and bundle size first, then
   attribute-driven re-render cost, then profiling-justified hot paths.**
   SSR/Declarative Shadow DOM is deferred repo-wide.
7. **Observers set up in `firstUpdated` re-attach in
   `connectedCallback`; values derived from slotted content are read at
   render, not cached on `slotchange`.**

## Decision tree

```text
Public API (attributes, properties, slots)?   -> pattern 2, then the contract
Styling or theming hook?                      -> pattern 3
Forms, focus, aria across the boundary?       -> pattern 4, a11y-checker
Booleans piling up, slots, shared state?      -> pattern 5
Slow render, bundle size, waterfalls?         -> pattern 6, fix top priority first
```

## Commands

None: this skill is guidance only.

## Resources

- `references/composition-patterns.md` and `references/performance-rules.md`: the repo-specific composition rules and the performance priority order.
- [`references/platform-fundamentals.md`](references/platform-fundamentals.md): what Lit covers and what stays the author's responsibility in this repo.
- [`references/api-and-interop-conventions.md`](references/api-and-interop-conventions.md): API naming and framework interop caveats worth remembering here.
- `spec/schemas/contract.schema.json`, `spec/api.json`: the API vocabulary.
