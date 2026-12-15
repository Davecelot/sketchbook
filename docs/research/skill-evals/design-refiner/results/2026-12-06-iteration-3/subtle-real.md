<!-- Iteration 3, current skill, evidence: sketchbook measure. 88,783 tokens, 71 s, 5 tool calls. Saved verbatim by the orchestrator. -->

## Review: Meridian & Hale homepage

**Brief, as I read it:** families planning estates read this slowly, and loudness puts them off. The page should earn trust first and end on "Schedule a call". The direction is quiet editorial: one serif face, generous white space, a single deep-teal accent, no cards or gradients. This is a review only, so I edited nothing.

**Evidence:** I ran `sketchbook measure` on meridian.html at 390 px and 1440 px, light and dark. I also read the source. Every number below says where it came from: measured (from the rendered page), read (from the source) or derived (calculated from those).

### Keep

- **The copy belongs to this firm and no other.** It names Seattle, flat fees quoted up front, one attorney per file, a cap of 20 engagements per attorney, and "If we are not the right firm for you, we will say so." You couldn't swap in a competitor's name. Don't touch it.
- **The editorial direction really shows on the page, not just in the brief:**
  - One rendered serif, Georgia (measured).
  - The lead paragraph keeps a real reading width, max 620 px at 18/30.6 (read and measured).
  - No radii and no shadows (measured).
  - Practice areas sit in a plain list rather than a card grid.
- **Contrast is comfortable everywhere.** Every text pair passes. The lowest is the "Schedule a call" link at 4.76:1 on #F2EFE6. Body text is 8.44:1 (measured).

### Findings

**1. On a phone the page is wider than the screen (blocker, Composition)**
- **Where:** the whole page at 390 px wide.
- **Evidence:** at a 390 px viewport the page renders 529 px wide (measured). The source has no media queries (read). These rules stay as they are at every width:
  - the two-column `.cols` grid (`2fr 1fr`, 48 px gap);
  - the three-item stats row;
  - the header nav, with 28 px between links;
  - 48 px side padding.
- **Effect:** phone readers have to scroll sideways or pinch to read every line. The "How we work" column gets squeezed into a sliver next to the main text. For readers who read slowly and distrust friction, this undoes the calm the design is going for.
- **Move:** add one small-screen breakpoint, around 720 px. Below it, stack `.cols` into a single column, let the stats row and nav wrap, and cut the 48 px side padding to 24 px.

**2. "Schedule a call" goes nowhere, and the page has no other way to reach the firm (blocker before publishing, Finishing)**
- **Where:** the contact block, the nav and the footer.
- **Evidence:** all five links are `href="#"`: Practice, Attorneys, Insights, Contact and "Schedule a call →" (read). The page shows no phone number or email. The footer has only the street address (read).
- **Effect:** a family that decides to call has nothing to call or click.
- **Move:** point "Schedule a call" at the real booking page, and put the firm's phone number as a `tel:` link next to it. Wire up the nav links at the same time.

**3. The teal accent marks things you can't click, so the main action gets lost (refinement, Color / Affordance)**
- **Where:** teal (#0F766E) is used for:
  - links: the nav and "Schedule a call";
  - text that isn't clickable: the "Trusts & Estates" kicker, the "How we work" heading, and the 30 px stat numbers "61", "1,400+" and "20" (measured).
- **Effect:** teal no longer tells people what they can press. The loudest teal on the page is the three large numbers. The action the page is meant to end on is a 15 px teal link that looks like the nav links. A slow reader's eye ends on the stats, not the call.
- **Move:** keep teal for links only. Set the kicker, the "How we work" heading and the stat numbers in the existing ink (#1F2933) or the quiet grey (#616E7C). That's one change, and it leaves the brief's single accent with one job.

### Questions

1. **Does the stats row need to be there?** "61 years" and "20 engagements" already appear word for word in the paragraph above it. A row of three numbers is a common template pattern. If the row isn't adding anything, cutting it makes the page quieter and fixes most of finding 3 as well. If you keep it, can "1,400+ plans since 1987" be backed up on request?
2. **For these families, is the first step a phone call or online booking?** The answer decides whether the closing action should be a phone number, a booking link, or both.

### Next move

Add the small-screen breakpoint from finding 1, then look at the page at 390 px. It's a few lines of CSS and the biggest problem a reader would hit. Point "Schedule a call" at its real destination in the same sitting.

### Not verified

- **Which element sets the 529 px width.** It's most likely the `.cols` grid or the stats row together with the header. I didn't take screenshots to confirm.
- **Hover and focus states.** The page has no `:focus-visible` rule, but it doesn't remove the browser's default focus outline either. I didn't do a live keyboard pass.
- **Dark mode.** Dark renders the same as light, which only matters if the firm promises a dark theme.
- **Smaller details I left out of the three findings:**
  - Section headings come in three treatments: 15 px uppercase teal, 24 px and 22 px. The 2 px gap between 24 and 22 reads as a slip.
  - The "How we work" column has 23 px of top padding (measured), one pixel off the 4 px rhythm.
  - The page has no meta description or favicon.
