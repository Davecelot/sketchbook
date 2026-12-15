<!-- Iteration 3, current skill, evidence: source only. 76,782 tokens, 71 s, 3 tool calls. Saved verbatim by the orchestrator. -->

## Review: gully.html

**Who it's for:** members, new skaters and the parents of 12–15s. They come to check when the park is open, what it costs and how to join. **Surface:** a single marketing and info page. The eye should land on the headline, then the hours, and finish on "Get a member card". **What must stay:** the loud, playful direction (brief.md). I reviewed the source only. Nothing was rendered, so every value below is read from the CSS or derived from it.

### About the "AI-generated slop" comment

The page doesn't support it, and I would not redesign. The closest named direction is *Playful / expressive*. That direction usually fails by stacking gradients, pills, emoji and bounce everywhere, and none of that is here. What is here are choices that come from this park and that a template wouldn't make:

- The caution stripe across the top copies the park walls.
- The numbers look hand-painted: the outlined "04" sign and the 01 / 02 / 04 zone numbers.
- One rotated sticker.
- Hard offset shadows on the button that press in when clicked.
- The schedule is a real table and the rules are a numbered list. The content wasn't forced into cards.
- The zone grid (2fr 1fr 1fr, read) gives the street course more room than the other two, so it isn't a row of equal cards.

The direction is working. What needs attention is smaller and practical.

### Keep

- **The copy is specific and honest.** "Lit until 22:00, dry when it rains, free on Sunday mornings", "the hubba the members poured in 2021", "the board at the gate is always right". You couldn't put another product's name on it.
- **The brand system is tight.** Two brand colours, ink, paper, one chunky radius (28px, read), one pill radius and one heavy display face. It reads as a decided system, not a theme.
- **The details hold up.** Tabular figures in the schedule, a visible focus outline (3px ink, read), and a reduced-motion fallback for the button press.

### Findings

**1. Session times are the faintest text on the page (Color, accessibility blocker)**
- **Where:** the Time column in "This week" (`td.time`).
- **Evidence:** the times use `--faint` #a08a66 on `--paper` #fff4dc (read), at 14px weight 600 (read). That is about 3.0:1 contrast (derived), below the 4.5:1 floor for text this size. They are also smaller than the day and session text (17px, read).
- **Effect:** the one thing people come to check is the hardest thing to read, especially on a phone outdoors. The hierarchy runs backwards.
- **Fix:** set `td.time` to `color: var(--ink)` at body size. `var(--muted)` would also work: it comes to about 6.9:1 (derived).

**2. The "Open today 15–22" sticker is wrong on most days (Purpose, truthfulness blocker)**
- **Where:** the sticker on the hero sign.
- **Evidence:** the text is hard-coded (read). Your own table only matches it on Monday and Thursday. Saturday runs 13:00–17:00 and Sunday 09:00–12:00. Friday isn't listed at all (read).
- **Effect:** someone who looks on a Saturday or Sunday, or comes on a Friday, gets the wrong hours from the loudest element on the page. A parent may arrive at a closed gate.
- **Fix:** have the sticker say something true every day, such as "Free Sundays 09–12", which the table already confirms.

**3. The second "Get a member card" button goes nowhere (Affordance, blocks the main action)**
- **Where:** the button inside the Member card section.
- **Evidence:** it links to `#join`, which is the section it's already in (read). The hero button goes to the same place. Nothing on the page says how you actually get a card, except "Parents sign the form at the gate on the first visit" for under-18s.
- **Effect:** the main action ends in a dead end. People press it, nothing happens, and adults never learn how to sign up.
- **Fix:** link it to the real sign-up form or page. If sign-up only happens in person, relabel it with that step, for example "Get your card at the gate, 15:00–22:00", and drop the link.

### Questions

1. **Are under-12s allowed?** The brief says the park is "open to anyone 12 and up". Rule 3 says "Under 12s skate with an adult on the deck." Parents will act on whichever one they read, so the page and the brief should agree.
2. **When is the park open outside the listed sessions?** Is it closed on Fridays? Is it open to everyone on Tuesday, Wednesday and Saturday outside those sessions? The answer decides whether the table needs a Friday row and an open-park line.

### Next move

Change `td.time` to `var(--ink)` at body size. It's one line, and it fixes the contrast failure and the backwards hierarchy on the content people use most.

### Not verified

- Nothing was rendered, so the 390 px and 1440 px layouts weren't checked. The main risk is the four-column schedule on a phone: long cells like "Women and non-binary night" sit next to tags and names.
- With the nav hidden under 760 px and nothing replacing it, I haven't checked how people get around on a phone.
- Hover and press behaviour, focus order, which fonts actually load ("Arial Black" falls back to Arial), and the exact rendered contrast.
- Whether there is a section 03. The zones jump from 01 and 02 to 04, so someone matching them to the wall numbers may look for the missing one.
