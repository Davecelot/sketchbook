# Composition patterns — repo rules

Generic component architecture is standard practice; these are the calls
this repo makes and why.

- **No boolean-attribute proliferation (CRITICAL).** Each boolean that
  branches internal state doubles the state space. Use an explicit
  `variant` attribute a shared template branches on once; a genuinely
  different shape (icon-only, chip) is its own element, not a boolean.
- **Named slots + a shared lightweight controller instead of a monolithic
  element with config props.** Prefer slot composition over configuration
  attributes.
- **UI is state-source-agnostic:** define a generic `state` / `actions`
  controller interface so a component doesn't know where its data came from.
- **Lift shared state into a controller object**, not scattered
  cross-element event listeners.
- **Reuse before building:** `src/controllers/roving-focus.ts` for roving
  keyboard focus; the form mixins in `src/mixins/` for controls. Ask before
  expanding scope into shared infrastructure.
- Enforced elsewhere: contract-first (`rule:contract-first`), test-first
  specs, token layering. This file covers only what checks can't see.
