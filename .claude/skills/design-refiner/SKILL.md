---
name: design-refiner
description: >
  Refine or critique interfaces so they feel specific, coherent and
  deliberately designed: remove unexamined defaults, improve hierarchy,
  type, color, content and motion, then verify the rendered result.
  Trigger: creating or editing UI, "does this look generic?", "critique
  this UI", "make it tasteful", "polish", "anti-slop", "refine the design",
  or a final visual pass before shipping.
metadata:
  author: sketchbook
  version: "1.0.0"
  changelog: Rendered from the shared workflow
  auto-invoke: See description
  allowed-tools: Governed by the client and user
---

# Design Refiner

Design taste is judgment, not a list of banned styles. This skill makes the interface more appropriate to its purpose and more coherent as a whole, then verifies the change. It treats a cluster of unexamined decisions as the problem; it does not treat Inter, cards, gradients, serif type, cream backgrounds, Tailwind, shadcn/ui, Lucide or dark mode as faults in themselves.

## When to use

Use this skill when:

- New UI is being designed or implemented and its visual direction needs to feel considered.
- An existing page, flow, component or screenshot looks generic, noisy, confusing or unpolished.
- The person asks for a taste pass, refinement, de-sloping, "make it look designed", or a final visual review.
- UI work is about to ship and nobody has looked at the rendered result.

Do not use this skill for:

- Brand or foundation value changes (use `foundations`; it owns `brand.config.json` and token presets).
- Component behavior, API or contract work (use `contract-author` or `component-builder`).
- A deep WCAG audit (use `a11y-checker`; flag accessibility issues found here, but do not replace it).
- A structured multi-perspective review of code, contracts or architecture (use `review-rangers`).
- Assembling new page templates from shared components (use `kits`).

---

## Critical patterns

### 1. The brief wins

Before styling anything, answer or infer:

1. Who is this for, and what do they come to do?
2. What is the surface: daily task, marketing decision, reading flow, immersive experience?
3. What should be noticed first, second, and where does the eye end (usually the primary action)?
4. What must stay: brand identity, content, behavior, accessibility requirements, existing system?
5. Is this a refinement or a redesign?
6. Which direction is it aiming for? Name the closest one from [references/directions.md](references/directions.md) and how this product departs from it. When the person offers references (one to three products they trust), take principles from them (scale, rhythm, density, motion character), never pixels, logos or brand assets.

State assumptions in one or two lines. Ask a question only when the answer would materially change the design. Do not restyle first and invent a justification later.

### 2. Evidence before judgment

Look at the rendered interface, not only the code. Prefer live rendering plus source; fall back to screenshots plus source, and say so. By default check 390 px and 1440 px wide, in light and dark when the product has both, the primary task, and the states that matter (default, hover, focus, active, disabled, loading, empty, error, success).

When a browser is available, `sketchbook measure <url|file>` reports the rendered values: type styles, colors and their roles, contrast against the real background, spacing, near-miss edges, sideways overflow, loaded fonts, motion. Every value you report carries one of four labels:

- **measured**: from a rendered page (`sketchbook measure`, devtools);
- **read**: taken from source, a token or a contract;
- **derived**: calculated from measured or read values;
- **estimated**: judged by eye, for example from a screenshot.

To keep the report readable, state a default once ("values are read unless marked") and label only the exceptions. A derived value is only as good as its inputs: check `box-sizing` before subtracting padding from a width.

Never present an estimate as a measurement: "body grey on cream, about 3.5:1 (estimated)" is honest; "3.5:1" from a screenshot is not. Timing, motion and responsive behavior cannot be judged from a still; mark them as not verified. When working from screenshots, name the device or viewport you assume and how you inferred the capture scale.

### 3. Preserve what works

Start with what is already good. Refinement keeps the established visual identity, content meaning, working behavior and accessibility. A redesign replaces the direction; only do that when the person asked for one. If a deliberate-looking choice differs from a generic rule, treat it as a decision to understand, not an error to erase. `spec/decisions/DECISIONS.md` and project guidance are evidence for intent — but intent leaves fingerprints (specificity to the product, a constraint honored, at least one non-template choice), in the layer the claim is about: good copy does not prove a visual direction. When the evidence shows a claimed direction is not operating, the finding is the challenge itself; see the critic brief's "When the evidence contradicts the brief".

### 4. Refine in impact order

Fix the highest-impact things first. Within each step, change the smallest coherent set of decisions.

1. **Content and structure.** Say what the product does for whom. Remove copy that would fit any product, invented testimonials, invented logos, invented metrics, fake urgency and unfinished sections. Prefer honest text over decorative filler.
2. **Real evidence.** Replace placeholder imagery, stock-photo clichés and generic illustrations with product captures, real photos, or—when none exist—well-set text. Never fabricate evidence.
3. **Composition.** Group related content (proximity, common region, alignment), establish hierarchy, and make the reading order match the intended order. Remove nesting and containers that add no meaning. Alignment, spacing and line-height problems come before any new decoration, effect or motion; never add an effect to rescue broken basics.
4. **Typography.** Use a limited type scale, limited weights, comfortable line length and line height, and one alignment strategy for body text. Give display text intentional treatment rather than either default sizing or obligatory giant type.
5. **Color.** Clarify action, state and emphasis. Check contrast for text, icons and boundaries. Remove color that signals nothing; do not replace it with a new accent that signals nothing either.
6. **Components and surface detail.** Reuse the established button, card, field and icon patterns. Fix inconsistent radii, borders, shadows, spacing and alignment. Remove decoration that does not aid recognition.
7. **Motion.** Move only what responds to the person, clarifies change, or directs attention, within the limits in [references/constraints.md](references/constraints.md), with a calm reduced-motion fallback.
8. **Finishing.** Page titles and descriptions, favicon, image names and alts, broken links and placeholders, metadata left by a generator.

### 5. One axis at a time

Changing size, color, position, spacing and decoration together to solve one problem hides which change worked and often creates a new problem. Prefer one design axis per move, then look again. For a type or spacing scale, either use the existing system scale or introduce a justified, documented exception; do not scatter random values to seem "designed".

### 6. Detector output is evidence, not a verdict

`sketchbook measure` and the hard limits in [references/constraints.md](references/constraints.md) are this project's own checks. If another local detector is available (for example an installed Impeccable or UX Agent detector), use it as a checklist of signals too. Review each finding in context before changing anything. A clean detector scan does not prove the design is good, and a flagged pattern may be an intentional brand choice. Respect documented ignores and design-system exceptions; do not install new tools or enable hooks as a side effect of this skill.

### 7. A bounded finish pass

After refining, verify before reporting done:

1. Compare before and after, rendered, at 390 and 1440 px, light and dark where both exist; `sketchbook measure` on both versions shows what moved.
2. Complete the primary task.
3. Check reduced motion where motion changed, and basic accessibility on what changed (contrast, focus, target size, landmarks and heading order for complete pages).
4. Run the relevant checks and tests: `npm run check`, component tests, `npm run test:component`, and behavior tests when behavior changed.
5. For a substantial change, ask a fresh-context reviewer using [agents/design-critic.md](agents/design-critic.md). Do not repeat more than two correction passes; stop and report what remains.

---

## Decision tree

```text
Is this a new design?
  YES -> establish the brief, choose one intentional direction, build, then run the finish pass.
Is this an existing design the person wants improved?
  YES -> preserve its direction; diagnose, refine, verify.
Does it need a different visual identity?
  Only if the person asked for a redesign -> say what changes and what stays.
Is the issue a brand or foundation value?
  YES -> stop; use `foundations`.
Is the issue accessibility, behavior or API?
  YES -> use the right skill; return here for the visual refinement.
```

---

## Workflow

### 1. Establish the brief

Read project guidance and the design context already present: `brand.config.json`, semantic tokens, nearby components or patterns, product briefs and decisions. For a component, read its contract. For a page, find its purpose and primary content. Summarize: audience, task, surface type, focal points, and what must stay.

### 2. Inspect

Render the target when possible: Storybook, a local page, a dev server, or screenshots supplied by the person. Walk through it as the intended user. Note your first impression and where the eye lands; compare it with the intended focal point.

### 3. Diagnose

Use the lenses in [references/taste-lenses.md](references/taste-lenses.md) and the limits in [references/constraints.md](references/constraints.md). Report strengths before problems. A candidate becomes a finding only when it passes the proof gate in [agents/design-critic.md](agents/design-critic.md): the **rule** it breaks (brief, decision, token contract, constraint, or a principle with a consequence for people), **where it renders** (measured, rendered, or a traced source path), and **one fix** naming an existing token, component or value. Then try to defeat it: is it a documented choice, does it read differently in context, would the fix be worse, what decision produced it? Same cause, one finding. Facts become findings; judgement calls become questions. "No supported findings" is a valid result. For each issue, write it in this shape:

> **Where** the pricing card. **Evidence** the plan price and description differ by 1 px. **Effect** it reads as a typo rather than a choice. **Move** use one size, or make the difference a full step on the scale.

Separate:

- **Blocker**: blocks understanding, use, accessibility, or truthfulness.
- **Refinement**: affects polish and coherence.
- **Preference**: a taste call with no consequence for people using it; label it as such and do not force it.

Do not invent a numeric quality score.

### 4. Refine

Apply blockers and high-impact refinements first. Keep edits scoped to the named surface and preserve behavior and accessibility. Reuse tokens and components; if a change requires a new foundation value, pause and use `foundations` rather than hardcoding values into component CSS. Record an intentional exception where project conventions require it.

A refinement summary states:

- **Changed**: each design decision and why, in one line each.
- **Kept**: decisions deliberately preserved.
- **Verified**: what you actually rendered and tested.
- **Open**: what needs a decision, real content, or a rendered check you could not make.

### 5. Finish

Run the bounded finish pass above. If the person asked for review only, stop at findings and do not edit. Otherwise present the result, the verification, and one or two clear follow-ups at most.

---

## Review-only critique

When the person asks for feedback, review or critique — "what feels off?", "review this screenshot", "is this good?" — diagnose without editing, unless they also asked for the fix.

1. Establish the brief (audience, task, surface type, focal points) and state the assumptions in one or two lines.
2. Gather evidence (`sketchbook measure` when a browser is available) and inspect with the lenses; apply the proof gate from **Diagnose**.
3. Report with the critic brief's labels, in this order:

   - **Keep**: at least one specific strength that should not be touched.
   - **Findings**: at most three, ranked by impact, each with where, labeled evidence, the effect on people, one fix and its lens. Taste-only calls say so. Nothing listed after the three.
   - **Questions**: at most two, only ones whose answers would change the design.
   - **Next move**: the one change worth making first, small enough to try in one sitting.
   - **Not verified**: what the evidence could not establish. Something checked and cut from Findings is not unverified: leave it out.

   A short report a person will act on beats an exhaustive audit they will skim. If nothing survives the gate, say so plainly.

4. On a revision — a new screenshot, a changed build, a list of edits — review the **delta**: what improved and which finding it resolves, what is still open or worse, and what the change itself introduced. Carry forward only the open items that still matter. A fresh-context critic ([agents/design-critic.md](agents/design-critic.md)) is optional here; use it when the surface is substantial or the person wants an independent opinion.

---

## Working with the design system

- Component-level styling follows the existing token layering: component → semantic → foundation.
- Semantic tokens are team-owned; changing a value is allowed when the change is part of the requested refinement. Renaming tokens belongs to `foundations`.
- Generated files are rebuilt, never hand-edited.
- A documented decision can earn back a generic-looking pattern: an intentionally consistent default is design, not slop, when it was chosen and fits the product.
- White space, one family, one radius, one accent and repetition are strengths when they serve the product; diagnose monotony only when it makes content harder to read or the system feel accidental.

---

## Commands

```bash
npm run check                 # deterministic checks; exit 2 = pass with overrides
npm run test:component        # component tests, when component code changed
npm run storybook             # render and inspect components and foundations
npx sketchbook status         # what is installed and current
npx sketchbook explain <token> # trace a value to its source
npx sketchbook measure <url|file> --json   # rendered values at 390 and 1440 px
npm run verify                # pre-merge gate, before reporting done
```

Use the browser, screenshot or dev-server tools the current client actually offers; if none can render, say the visual checks are unverified.

---

## Resources

- `agents/design-critic.md`: fresh-context, read-only critique of a substantial refinement or revision; holds the proof gate, the report labels and delta-review rules.
- `references/taste-lenses.md`: the review lenses, the reflex test, common default-pattern signals, and anti-overcorrection rules.
- `references/constraints.md`: hard limits for motion, color, surfaces and interaction.
- `references/directions.md`: named visual directions with their markers and failure modes.
- `references/sources.md`: credits for the ideas this skill builds on.
