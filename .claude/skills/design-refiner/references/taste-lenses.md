# Taste lenses

Read the lens that matches the problem; do not run every lens on every target. These are prompts for judgment, not pass/fail rules.

## Purpose and specificity

The most common form of generic design is not one wrong color: it is content and composition that could belong to any product. Ask:

- Could this page be swapped for a competitor's by changing the logo? What would have to change so it could not?
- Does the hero say what the product does and for whom, in words someone would actually use?
- Is every section there because this product needs it, or because the template had it?
- Is there real evidence: product captures, real photos, real quotes, real numbers with sources? If none exists, honest text is better than invented proof.
- Is anything invented that must not be: testimonials, customer logos, usage figures, security seals, urgency?

## Composition and hierarchy

- What should be noticed first, second, and where does the eye end?
- Does size, weight, color, isolation or placement support that order?
- Are related things grouped more tightly than unrelated things?
- Is there a container, divider, shadow or nested card that adds no grouping meaning?
- Is the reading order the order a person would want to act in?
- Does a compositional break mean something, or is it noise?

## Typography

- Is the scale limited and intentional (roughly three or four sizes per screen)?
- Do sizes that differ do so clearly, or do near-equal sizes read as mistakes?
- Are weights limited? Does bold carry emphasis somewhere meaningful?
- Is body text left-aligned in left-to-right reading, with a comfortable measure and line height?
- Is display type deliberate: an intentional scale choice, not default sizing and not obligatory giant type?
- Is case used consistently per role, with all caps reserved for short labels?

## Color

- What does each accent ask the person to do? If the answer is "nothing", remove it or give it a job.
- Is contrast sufficient for body text, large text, icons, boundaries and states?
- Does color clarify action and state, or is it decoration repeated on every icon?
- Is a gradient, tint or glow earning its place, or substituting for a decision?
- Are the existing brand ramps and semantic tokens being used rather than ad-hoc hex values?

## Components and surface detail

- Does each repeated role use one pattern (buttons, cards, fields, links, headings)?
- Are spacing values from the system scale, or from a small set of justified exceptions?
- Are radii, borders, shadows and iconography consistent where they should be?
- Is there an icon in a colored tile, a badge, an eyebrow label or a repeated card grid that no longer communicates anything?
- Is imagery real, legible, and not hidden behind an overlay or mask that damages it?

## Motion and feedback

- Does each animation respond to something the person did, explain a change, or direct attention?
- Do small transitions sit around 150–300 ms, with easing that suits entering and leaving?
- Does large content move slower and softer than small controls?
- Is there a calm reduced-motion fallback, with no essential information hidden inside motion?
- Are hover effects limited to things that respond to interaction?

## Finishing and provenance

- Do the page title, description, favicon and share image reflect the product, not the generator?
- Are file names, alt text and links clean and meaningful?
- Are there comments, class names, variables or assets that identify an unreviewed generated scaffold? Remove residue, not useful code.
- Are there leftover placeholders, `#` links, lorem text, disabled sections or example content?

## Common signals, read in context

One signal means "look here". A cluster means a design was published without decisions. These examples are frequent starting points, not automatic findings:

- The template's default type family used everywhere with no second voice, while the product has a brand.
- One accent color from a framework default, repeated on every icon and heading.
- Identical card grids repeated section after section, each with the same radius and an icon tile above the heading.
- Small uppercase labels above every heading, regardless of whether they order anything.
- Centered hero with badge, title, subtitle and two buttons, identical across pages.
- Copy that works with any product name substituted in.
- Motion on things that are not interactive, and every block fading in on scroll.
- Default titles, favicons, image names and builder residue in the markup.

Before acting on a signal, check the design system and decisions. A deliberate system (one type family, one accent, consistent cards) is design, not slop.

## Anti-overcorrection

Removing one default costume often produces the opposite costume. Watch for:

- Replacing the familiar font with a display face that hurts reading.
- Replacing default spacing with arbitrary values that break the scale without meaning.
- Obligatory asymmetry, oversized headlines, italic serif display text, cream paper, hard shadows or texture, used because they are "not generic".
- Adding motion, marquee or scroll effects to prove personality.
- Stripping useful repetition, consistency or density in the name of variety.
- Fixing a taste signal while leaving a content, hierarchy or accessibility problem.

A tasteful result can be quiet, bold, dense, editorial or playful. It is specific to the product, coherent across the surface, and honest about what it shows.

## Finding quality

A finding without a consequence for the people using the design is a preference, not a defect. Strong findings are specific, evidence-based and minimal:

- Weak: "the typography feels off."
- Strong: "the price and plan description differ by 1 px, so the price reads as a typo; use one size or a full scale step."

Score nothing numerically. Rank by impact: blockers, refinements, then labeled preferences.
