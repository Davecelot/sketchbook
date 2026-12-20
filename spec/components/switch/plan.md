---
stage: ready
next: Done. A person moves the registry status on (beta, then stable with the audits R1 asks for).
basis: SB-0011
test-first: unverified (pre-record, green)
approved-by: Davecelot
approved-on: 2026-12-10
approved-contract: sha256:f26b8b4ec54b8fcc8bfe06562cb8f8a7b68b979a19af1f4360784b25a93add6f
approved-plan: sha256:9432c872744701ee54346318fb28d9e78b6b3423dfc3526704be237750f3f38a
---

# Plan: Switch (planning gate)

Status: Approved under SB-0011 (owner pre-approval, 2026-11-08).

## Scope
`sb-switch`: native checkbox with `role="switch"` in the shadow root, Field horizontal layout, sizes default and sm. Form-associated.

## Files (in build order)
| Step | File |
| --- | --- |
| 1 | `src/components/switch/Switch.stories.ts` |
| 2 | `playwright/tests/switch/switch.behavior.spec.ts` (first, must fail) |
| 3 | `src/components/switch/Switch.scss` -> `Switch.styles.ts` |
| 4 | `src/components/switch/Switch.ts`, `index.ts` |

## Test plan
Role switch with name, label click, Space toggles, thumb moves, sizes (matrix), required/error validity, input and change composed, focus ring, form value, reset, disabled, disabled fieldset, label for, axe.

## Accessibility deviations
- From the visual reference: track 3:1 (color.input), solid focus ring.
- Sizes: 20/16 px track heights instead of 18.4/14 (foundation scale).

## Open questions (recommendation first)
- aria-checked? No: native checkbox with role=switch exposes it; ARIA in HTML forbids aria-checked here.
- Semantic tokens added: `size.switch.width`, `height`, `width-sm`, `height-sm`, `space.switch.inset`.
