---
name: playwright-worker
description: >
  Real-browser behavior tests for Sketchbook Web Components with Playwright
  against the built Storybook: keyboard, hover/focus/disabled states, events
  and attributes across the shadow DOM. No visual regression. Trigger:
  creating, updating or running Playwright tests for a component, or browser
  QA of its rendered states.
metadata:
  author: sketchbook
  version: "1.0.0"
  changelog: Rendered from the shared workflow
  auto-invoke: See description
  allowed-tools: Governed by the client and user
---

# Playwright Worker

> **Setup:** the infrastructure lives under `playwright/` at the repo root:
> the Playwright config, `fixtures.ts`, `helpers/` and
> `tests/<name>/<name>.behavior.spec.ts`. Specs run against the built
> Storybook (`npm run test:component` is the entry point). There is no
> coverage tooling and no visual regression (see "Visual regression" below).
> First time only: `npx playwright install chromium`.

## When to use

- Testing browser-level behavior code review can't catch: hover states,
  keyboard navigation, focus, disabled/loading states, attribute
  reflection, click/event dispatch across the shadow DOM boundary.
- Validating a component's behavior across its Storybook story variants.
- Doing interactive browser QA of a component's rendered states.

Do not use this skill for:

- Contract or schema validation (use `npm run check`).
- Accessibility auditing as the primary method (use `a11y-checker` first;
  Playwright supplements it with real keyboard/focus behavior, it doesn't
  replace the WCAG audit).
- Logic/unit testing: this repo has no unit test runner; don't invent one
  here as a side effect of this skill.

## Critical patterns

1. **Story URLs go through `gotoStory(page, storyId, tagName)`** — it
   waits for the custom element to be defined and upgraded before
   assertions run. `test` and `expect` come from `playwright/fixtures.ts`,
   not `@playwright/test`.
2. **Story ID convention:** title `Components/Button` + story export
   `Default` → `components-button--default`; multi-word names kebab-case.
3. **One folder per component:** `playwright/tests/<name>/<name>.behavior.spec.ts`.
   Component tests are TDD (`features.testFirst`): write the spec first,
   watch it fail, then implement. Story IDs stay string literals — each
   spec reads standalone. A helper used by more than one spec belongs in
   `playwright/helpers/` (check it before writing one inline; the helper
   types there are the API reference).
4. **Assert against the real rendered shadow DOM per story**
   (Given-When-Then). Playwright locators pierce open shadow DOM — chain
   through the host element (`page.locator('sb-button').locator('button')`),
   don't reach into `shadowRoot` manually.
5. **Events retarget to the host when crossing the shadow boundary** (native
   DOM events are `composed: true`), so a listener on the custom element
   fires from a click on the internal control.
6. **Playwright MCP for exploratory QA only.** The repo's `.mcp.json`
   configures a `playwright` MCP server; use it for chat-driven inspection
   of rendered states. Anything worth keeping becomes a committed spec file
   under `playwright/tests/`; MCP sessions are not a substitute for tests.
7. **Screen-reader views (`expectScreenReaderView`).** When the contract
   binds keys beyond Tab and Enter, add a `screen-reader view: ...` test:
   press the keys, wait for the UI to settle, call it once per state that
   changes what is announced. Views live in
   `playwright/tests/<name>/__screen-reader__/`; story views are written by
   `tests/screen-reader/stories.spec.ts`. A new view fails once so someone
   reads it. Read the view diff before updating: a changed view is a review
   item, not a pass (SB-0113). Views are optional (SB-0127): check S1
   validates the views a component has stored and never fails one for
   having none.

## Decision tree

```text
Testing rendered DOM / attribute reflection? → .behavior.spec.ts + toHaveText/toHaveAttribute
Testing keyboard/focus/click (interactive)?  → .behavior.spec.ts + keyboard/click assertions
Keys that change what is announced?    → add a screen-reader view test, see pattern 7
Testing visual appearance?              → not set up (see "Visual regression" below)
Want interactive chat-driven QA?        → Playwright MCP, see pattern 6
```

## Visual regression — not set up

There is no visual regression in this repo: no `toHaveScreenshot()` specs
and no tracked screenshot baselines. Pixel baselines are
rendering-environment-specific (antialiasing, font hinting), so they only
help when generated and diffed in one consistent environment. Don't add
screenshot specs as a side effect of this skill.

Position in the component-verification chain: after implementation and
`a11y-checker`, as the last check that exercises the component in a real
browser rather than reading its source.

## Commands

```bash
npm run test:component              # run the behavior specs (built Storybook)
npm run test:component -- tests/<name>   # focus one component
npx playwright show-report          # HTML report after a run
```

## Resources

- Config: the Playwright config under `playwright/`
- Shared helpers: `playwright/helpers/` (their TypeScript types are the helper API reference; form controls use `forms.ts`: `mountForm`, `formEntries`, `recordEntriesOnChange`)
- Storybook: `http://localhost:6006`
- Tests: `playwright/tests/<name>/<name>.behavior.spec.ts`
