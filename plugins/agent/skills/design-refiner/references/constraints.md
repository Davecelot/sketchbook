# Constraints

Hard limits for refinement work. They hold unless the project's contract, motion spec or a recorded decision in `spec/decisions/DECISIONS.md` says otherwise; in that case the project wins and the exception is named in the summary. Unlike the lenses, a broken constraint is a finding without further debate, but it still needs a location and a fix.

## Motion

- Feedback to a direct action (press, toggle, hover) finishes within 200 ms; larger transitions (panels, dialogs, route changes) within 300 ms.
- Animate `transform` and `opacity`. Animating width, height, top, left, margin or padding forces layout on every frame.
- No overshoot, bounce or elastic easing unless the product's motion spec asks for it.
- Blur is at most 8 px and runs once; never a continuous or looping blur, and never on large surfaces.
- Loops stop when off screen, and every animation has a `prefers-reduced-motion` alternative.
- Motion only where there is no request is a finding: entrance animation needs a reason.

## Color and type

- One accent per view for the primary action. Status colors (success, warning, error) are separate and mean only their status.
- Emphasis comes from size, weight or position in a solid color; never gradient-filled text.
- Numbers that line up in columns or update in place use tabular figures.
- Body text and the contrast pairs meet the project's floors in `spec/tokens/contrast.json`.

## Surfaces and layout

- Shadows mark things that float above the page (menus, popovers, dialogs, toasts); resting content gets space or a border instead.
- Full-height layouts use dynamic viewport units (`dvh`), not `vh`, so mobile browser bars do not cut content.
- Layering uses the project's z-index scale; no one-off values.
- Safe-area insets are respected on edge-to-edge layouts.

## Content and interaction

- An empty state offers one clear next action.
- An error appears next to what caused it and says how to recover.
- A destructive action asks for confirmation in a way that names what will be lost.
- A focus outline is never removed without a visible replacement.
- Paste is never blocked in inputs.
