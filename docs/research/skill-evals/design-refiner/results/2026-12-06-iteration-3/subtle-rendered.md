<!-- Iteration 3, final skill, new case subtle-rendered (meridian with the phone layout and links repaired). Evidence: sketchbook measure. Saved verbatim by the orchestrator. 90,739 tokens, 81 s, 6 tool calls. -->

## Review: Meridian & Hale homepage

**Brief, as I read it:** families planning an estate. They read slowly, they are wary of anything loud, and they come to decide whether to book the free first call. The surface is a marketing decision page read like an essay. The direction is Editorial in a quiet form. It departs from the usual editorial page in two ways: it has no imagery, and it uses a single teal accent. This is a review only, so I edited nothing.

**Evidence:** I ran `sketchbook measure` at 390 and 1440 px, light and dark, and read the source. Values are **measured** unless marked otherwise. I saw no screenshots.

### Keep

- **The direction is real.** The brief's claim holds up on the page. There is one family (Georgia, rendered) and every text style is weight 400 except one. Radii, shadows and gradients: none. There is one accent hue. Rules separate content instead of cards. A template would not make these choices for this page.
- **The copy is specific to this firm and honest.** Examples: "we limit each of us to twenty active engagements"; flat fees "quoted before work begins"; "the decisions nobody wants to talk about at dinner"; "if we are not the right firm for you, we will say so". Keep this voice.
- **Reading comfort.**
  - Body text contrast is 8.44:1, and the smallest grey (stat labels) is 4.99:1. Every pair passes.
  - The lead is 18 px on a 30.6 px line height, capped at 620 px (**read**). That is roughly 65 to 70 characters per line (**estimated**).
  - The page is generous without wasting space.

### Findings

**1. Teal marks both "you can click this" and "look at this", and the one primary action ends up the quietest teal on the page.**
- **Where:** the "Trusts & Estates" kicker, the "How we work" heading and the three stat numbers use the same `#0F766E` as the nav links and "Schedule a call →". The measure report flags it as a color-role conflict.
- **Evidence:** the stat numbers are 30 px teal (5.24:1). The call link is 15 px teal inside the tinted contact panel.
- **Effect:** the reader can no longer tell what is clickable by its color. The page should end at the call. Instead, the loudest colored thing a reader meets is "61 / 1,400+ / 20", and the call is a small link of the same color further down. For a reader wary of loudness, the emphasis falls on the bragging, not on the invitation.
- **Move:** set the kicker, `.col-rule h2` and `.stat .n` to the ink color `#1F2933`, and keep teal only for links. The page then still has one accent, and it now has one job.
- **Lens:** Color / Affordance.

**2. The three section headings have three different treatments, and one of them is a browser default nobody chose.**
- **Where and evidence:**
  - "What we handle" is 24 px / 400.
  - "Start with a conversation" is 22 px / 400.
  - "How we work" is 15 px / 700, uppercase, tracked, teal.
  - `.practice h2` and `.contact h2` set `font-weight: 400`, but `.col-rule h2` does not (**read**). The only bold text on the whole page is the browser's default `h2` weight leaking through.
  - That label also differs from the kicker, the page's other uppercase label (13 px / 400 / 2.2 px tracking versus 15 px / 700 / 1.8 px).
- **Effect:**
  - Headings at the same level don't look like the same level.
  - 22 versus 24 px reads as a slip, not a step.
  - The single bold block pulls the eye into the sidebar ahead of the main paragraph.
- **Move:** define one heading role. The two full-width headings both use 24 px / 400 (contact goes from 22 to 24). "How we work" takes the kicker's label treatment at 13 px / 400. After finding 1 is applied, that means ink, not teal.
- **Lens:** Typography.

**3. The stats band repeats the sentence directly above it.**
- **Where:** the left column (**read**). The paragraph ends with "a combined 61 years" and "twenty active engagements… so nothing is handed to a junior". The band then shows **61** "combined years" and **20** "active engagements per attorney, max". "How we work" makes the same point a third time ("you will not be passed between associates").
- **Effect:** a slow reader meets the same two facts twice within a few lines. The repetition is set in the page's largest colored type. The big-number band is the one block that changes the tone from counsel to marketing. Only "1,400+ plans since 1987" is new.
- **Move:** remove the `.stats` band and work "more than 1,400 plans since 1987" into the paragraph's last sentence. The proof stays, set as prose at the same level as everything else.
- **Lens:** Purpose. This is a fact about duplication; whether a band of numbers suits this audience at all is partly a judgment call.

### Questions

1. **Can the homepage name the five attorneys,** even as one line of names linking to /attorneys? "One attorney owns your file" is the firm's central promise. Showing who those people are would change what the page puts first, more than any visual change would.
2. **Is the stats band something a partner or marketing asked for?** If it has to stay, finding 3 becomes "keep only 1,400+, set in ink" instead of "remove it".

### Next move

Make the three color edits from finding 1: kicker, `.col-rule h2` and `.stat .n` to `#1F2933`. Then look again at where the eye ends up. It should end at "Schedule a call →".

### Not verified

- **Rendered appearance:** I saw no screenshots. Composition and where the eye lands are judged from measured values and the source.
- **States and fonts:**
  - Hover and focus were not seen. The nav hover underline was **read**. No custom `:focus-visible` style exists, and the browser default outline is not removed.
  - How the stats wrap at 390 px was not seen.
  - The serif fallback on devices without Georgia was not checked, for example Android.
