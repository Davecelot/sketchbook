<!-- Iteration 3 rerun, after three skill fixes (no cut list under Not verified, state a default label once, check box-sizing). Evidence: sketchbook measure. 89,416 tokens, 77 s, 8 tool calls. Saved verbatim by the orchestrator. -->

## Review: Meridian & Hale homepage

**Brief, as I read it:** families planning estates read this slowly, often on a phone. They need to understand what the firm does, decide whether to trust it, and end on one action: schedule the first call. The brief names an Editorial direction (serif type, generous white space, one deep-teal accent, no cards or gradients). This page departs from it by being more restrained than magazine-style editorial: there are no images, and the content leads. I treated this as a pre-publish review only. I edited nothing.

**Evidence:** I ran `sketchbook measure` on `meridian.html` at 390 px and 1440 px, in light and dark. Numbers are **measured** unless marked otherwise. Anything taken from source is marked **read**. The page has no dark theme, and the brief doesn't promise one, so I didn't judge it.

### Keep

- **The copy is specific to this firm.** For example: "the decisions nobody wants to talk about at dinner", "no hourly meter running while you explain your family", the twenty-engagement cap, and the offer to refer you elsewhere if they aren't the right fit. You couldn't swap in a competitor's name. This is the strongest part of the page and exactly right for a reader who distrusts loudness.
- **The editorial direction really is in place, not just claimed.** There's one family (Georgia, rendered), no radii, no shadows, no motion. Hairline rules do the grouping instead of boxes. The 2fr/1fr column with a ruled sidebar is a layout a template wouldn't produce.
- **Contrast is comfortable throughout.** Body text #3E4C59 on #FBFAF7 is 8.44:1. The quietest text, the stat labels (#616E7C), is 4.99:1. Headings are 14.14:1. Nothing fails the 4.5:1 floor.
- **The spacing is chosen.** 98% of spacing values fit a 2 px base. The large steps (40/48/56/64/72/96) give the reading pace the brief asks for.

### Findings

**1. Blocker: the page is wider than a phone screen**
- **Where:** the whole page at 390 px.
- **Evidence:** at 390 px the page renders **529 px wide** (measured), so it scrolls sideways. The stylesheet has no media query at all (read). The `.cols` grid stays at `2fr 1fr` with a 48 px gap and 48 px side padding, and `.stats` is a non-wrapping flex row of three items with 40 px gaps (read). Together they need roughly 550 px or more (derived from those values). The header puts the firm name and four nav links on one line with 48 px padding, which probably overflows as well (estimated).
- **Effect:** many families will open this on a phone. The measure is unstable, the right column gets clipped or needs sideways panning, and the first impression of a firm selling "plans that hold" is of something that doesn't fit.
- **Fix:** add one narrow-viewport rule (about `max-width: 640px`):
  - `.cols` becomes a single column, and the sidebar's left border becomes a top rule.
  - `.stats` gets `flex-wrap: wrap`.
  - Side padding on `header`, `.wrap` and `footer` drops from 48 to 24 px, one step down the scale you already use.
  - The header is allowed to wrap.
- **Lens:** Composition.

**2. Blocker before publishing: every link, including the only call to action, goes nowhere**
- **Where:** the four nav links and "Schedule a call →".
- **Evidence:** every `<a>` has `href="#"` (read). The page has no phone number or email anywhere. The footer gives only a street address (read).
- **Effect:** a reader who has been persuaded right to the last line has no way to reach the firm. For this audience the call is the whole purpose of the page.
- **Fix:** point "Schedule a call" at the real booking page, or at `tel:`/`mailto:` if booking happens by phone. Point the nav at its sections or pages before publishing.
- **Lens:** Finishing.

**3. Refinement: the teal accent is spread across labels and numbers, so the single action doesn't stand out**
- **Where:**
  - the kicker "Trusts & Estates"
  - the "How we work" heading
  - the three stat numbers
  - the links
- **Evidence:** measure reports that #0F766E is used on both interactive and non-interactive text (measured, all viewports). The only call to action is a 15 px teal text link, the same size as body text (measured), at the very end of the page.
- **Effect:** the brief's "single accent" is single in hue but not in role. Teal means "label", "number" and "you can press this" all at once. Readers therefore lose the one cue that marks where to act, and the eye doesn't end on "Schedule a call".
- **Fix:** keep teal for links only. Set the kicker, the "How we work" heading and the stat numbers in #1F2933, the existing heading colour. That leaves "Schedule a call →" as the one teal element in the closing section, so it can stay a quiet link and still be found.
- **Lens:** Color.

### Questions

1. **Should the stats row stay, and are its numbers sourced?** The paragraph directly above already states "61 years" and "twenty active engagements", so the row repeats it in larger, coloured type. That's the one louder, template-like moment on an otherwise quiet page. If "1,400+ plans since 1987" can't be documented (bar advertising rules often require that), the row might be better removed than restyled.
2. **Do your clients phone rather than book online?** If so, a visible phone number beside "Schedule a call" would change what the closing section, the header and the footer should show.

### Next move

Add the narrow-viewport rule from Finding 1 and check the page again at 390 px. It's a few lines of CSS, and it's the difference between a page that works on a phone and one that doesn't.

### Not verified

- Which element causes most of the overflow. I derived the grid and stats row from the source but couldn't inspect them individually, because the browser tool wasn't available.
- Hover and keyboard focus in a live browser. The page has no `:focus-visible` style but also doesn't remove outlines (read), so browser default focus should show. I didn't see it rendered.
- Behaviour between 390 and 1440 px, for example a tablet around 768 px.
