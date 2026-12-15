# Taste lenses

Read the lens that matches the problem; do not run every lens on every target. These are prompts for judgment, not pass/fail rules. Tag each finding with its lens name.

## The reflex test

Before any lens, ask of the element in question: **what decision produced this?** A gradient, a card grid or a serif headline is fine when something about the product chose it. When nothing did, and it is there because the template or the model's average put it there, the missing decision is the finding, not the style.

## Purpose

The most common form of generic design is not one wrong color: it is content and composition that could belong to any product. Ask:

- Could this page be swapped for a competitor's by changing the logo? What would have to change so it could not?
- Does the hero say what the product does and for whom, in words someone would actually use? Phrases such as "unlock the power of" or "welcome to our platform" fit every product, so they say nothing about this one.
- Is every section there because this product needs it, or because the template had it?
- Is the content in the right container: a list when people scan, cards when items are separate objects, a table when people compare across rows?
- Is there real evidence: product captures, real photos, real quotes, real numbers with sources? If none exists, honest text is better than invented proof.
- Is anything invented that must not be: testimonials, customer logos, usage figures, security seals, urgency?
- Is the polish right for the stage? A concept needs a clear idea, a test needs working flows, a handoff needs every state.

## Composition

- What should be noticed first, second, and where does the eye end?
- Does size, weight, color, isolation or placement support that order, or is a minor element simply louder?
- Are related things grouped more tightly than unrelated things?
- Is there a container, divider, shadow or nested card that adds no grouping meaning?
- Is the reading order the order a person would want to act in?
- Does a compositional break mean something, or is it noise?
- Across a flow of several screens, do buttons, cards, fields and states keep the same anatomy? A style that holds on screen one and drifts by screen four means no system was carried forward.
- Fundamentals first: an alignment, spacing or line-height problem outranks any idea for adding interest. Never propose an effect to rescue a layout whose basics are broken.

## Typography

- Is the scale limited and intentional (roughly three sizes per section, four per screen)? Can a change of weight, color or spacing separate two levels before a new size is introduced?
- Do sizes that differ do so clearly, or do near-equal sizes read as mistakes?
- Are weights limited? Does bold carry emphasis somewhere meaningful? If the project fixes its weights, check them against that policy.
- Is body text left-aligned in left-to-right reading, with a comfortable measure and line height?
- Does each text role (headings, running text, field labels, figures, links and buttons, captions) look the same everywhere it appears?
- Is display type deliberate: an intentional scale choice, not default sizing and not obligatory giant type?
- Is case used consistently per role, with all caps reserved for short labels?

## Color

- What does each accent ask the person to do? If the answer is "nothing", remove it or give it a job.
- Give each hue one role. A hue that marks what you can click should not also tint headings, numbers or dividers; once it does both, people lose the cue that tells them where to act.
- Two colors a hair apart in the same role are almost always one token drifting, not a choice. Neutral ramps hold up best as a few named steps (body text, quiet text, border) rather than many hand-picked greys; route ramp changes to `foundations`.
- Contrast sets depth. The text that matters most should carry the strongest contrast and supporting text less; check that nothing minor out-shouts something important and nothing important fades. The floors are the project's own pairs in `spec/tokens/contrast.json` (text 4.5:1, large text and UI parts 3:1).
- Read the screen in greyscale: does any state or meaning depend on hue alone?
- Is a gradient, tint or glow earning its place, or substituting for a decision?
- Are the existing brand ramps and semantic tokens being used rather than ad-hoc hex values?

## Components

- Does each repeated role use one pattern (buttons, cards, fields, links, headings)?
- Are spacing values from the system scale, or from a small set of justified exceptions?
- Are radii, borders, shadows and iconography consistent where they should be? Nested corners should step down so inner and outer curves stay parallel.
- Do the icons look like one set: matching stroke, size and corner style? Is each icon clearer than the word it stands beside, or would the word alone do?
- Is there an icon in a colored tile, a badge, an eyebrow label or a repeated card grid that no longer communicates anything?
- Is imagery real, legible, and not hidden behind an overlay or mask that damages it? Does a dynamic image still work when it is very light, very dark, or missing?

## Precision

Correct numbers can still look wrong. Ask:

- Are there two edges, or two gaps, that differ by one or two pixels? A near-match reads as an accident; make them equal, or make the difference a full scale step.
- Does a glyph or icon that sits inside a shape (a circle, a button, a badge) look centered, not just measure centered? Triangles and asymmetric glyphs usually need a nudge.
- Do borders, dividers and radii continue where a shape continues and stop where it ends?
- At high zoom: the gap between an icon and its label, awkward line breaks, hover edges. Are the small decisions made?

## Affordance

- Is moving forward the most prominent action on the screen, and is it obvious what can be pressed and what cannot?
- How many action levels are there? Two or three distinct ones read clearly; strong styling on everything means nothing stands out.
- Does an action that deletes, sends or charges look as weighty as it is, kept apart from routine controls and harder to hit by accident?
- Does disabled look unavailable but stay legible, and does a secondary action still read as pressable?
- Do hover, focus, pressed and loading stay true to what the control does?

## States and stress

- Are the states the surface can enter designed: default, hover, focus, active, disabled, loading, empty, error, success?
- What happens with real content: a very long name, an empty optional field, a translated label 40% longer, a dense table, overflow?
- When something fails, is blocked or is done, does the screen tell the person what to do next?
- Where the product chose a setting on someone's behalf, is that choice visible and reversible?

## Motion

- Does each animation respond to something the person did, explain a change, or direct attention?
- Do small transitions stay short (see [constraints.md](constraints.md) for the numbers), with easing that suits entering and leaving?
- Does large content move slower and softer than small controls?
- Is there a calm reduced-motion fallback, with no essential information hidden inside motion?
- Are hover effects limited to things that respond to interaction?

## Finishing

- Do the page title, description, favicon and share image reflect the product, not the generator?
- Are file names, alt text and links clean and meaningful?
- Are there comments, class names, variables or assets that identify an unreviewed generated scaffold? Remove residue, not useful code.
- Are there leftover placeholders, `#` links, lorem text, disabled sections or example content?

## Common signals, read in context

One signal means "look here". A cluster means a design was published without decisions. Apply the reflex test to each:

- The template's default type family used everywhere with no second voice, while the product has a brand.
- Framework default tokens left untouched (color ramp, radius, shadow, type). A match is a question, not a verdict: what did the product decide instead?
- One accent color from a framework default, repeated on every icon and heading; a purple-to-blue gradient as the house accent.
- Gradient-filled headline or metric text; emphasis is clearer from size or weight in one solid color.
- A neon or glowing accent on a near-black page offered as the dark mode.
- Identical card grids repeated section after section, each with the same radius and an icon tile above the heading; emoji standing in for an icon set.
- Cards inside cards: containers multiplied until no content sits on the page itself.
- Small uppercase labels above every heading, regardless of whether they order anything; eyebrows set in a monospace face.
- A colored stripe down one side of a box whose corners are rounded.
- Emphasis on emphasis: badges stacked on badges, layered overlays, decoration on every element so none stands out.
- Centered hero with badge, title, subtitle and two buttons, identical across pages.
- Copy that works with any product name substituted in.
- Motion on things that are not interactive, and every block fading in on scroll.
- The page reads as a theme or builder default rather than something made for this product.
- A brief that claims a deliberate direction while the page shows no choice a template would not also make. The claim itself is what to examine (see the critic brief).
- Default titles, favicons, image names and builder residue in the markup.

Before acting on a signal, check the design system and decisions. A deliberate system (one type family, one accent, consistent cards) is design, not slop.

## Anti-overcorrection

Removing one default costume often produces the opposite costume. Watch for:

- Replacing the familiar font with a display face that hurts reading.
- Replacing default spacing with arbitrary values that break the scale without meaning.
- Obligatory asymmetry, oversized headlines, italic serif display text, cream paper, hard shadows or texture, used because they are "not generic".
- A cream canvas with a burnt-orange accent reached for as the safe "tasteful" look: the reflex that replaced the purple gradient. It is a decision only when the product gives a reason for it.
- Adding motion, marquee or scroll effects to prove personality.
- Stripping useful repetition, consistency or density in the name of variety.
- Fixing a taste signal while leaving a content, hierarchy or accessibility problem.
- Recommending the same corrective look on every project; our own suggestions become a template if they never vary.

This list governs what you propose. When the page already uses one of these, check the source first, then judge it like any other choice: by whether the product gives it a reason.

A tasteful result can be quiet, bold, dense, editorial or playful. It is specific to the product, coherent across the surface, and honest about what it shows. When novelty is wanted, spend it on one signature moment and keep the rest familiar.

## Finding quality

A finding without a consequence for the people using the design is a preference, not a defect. Strong findings are specific, evidence-based and minimal:

- Weak: "the typography feels off."
- Strong: "the price and plan description differ by 1 px, so the price reads as a typo; use one size or a full scale step."

Describe a problem as a missing decision or a craft fault ("this spacing was not chosen for anything; pick a scale step"), never as a lack of "taste". Score nothing numerically. Rank by impact: blockers, refinements, then labeled preferences.
