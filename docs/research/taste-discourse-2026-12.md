# Taste and generic UI: what designers said in December 2026

This note records what working designers and builders said publicly about "taste" and generic, AI-made interfaces, and what Sketchbook changed because of it. Use it when you change the `design-refiner` skill and want to know why a rule exists.

**Method.** On 6 December 2026 we read the design discussion on X: a curated design feed plus searches for generic AI UI, "vibe coded" interfaces, default component themes, and design taste in agents. We only read; we didn't interact. Several post pages were rate-limited, so for two sources only the title and search snippet were available. The maintainer keeps the evidence (post links and screenshots) outside the repository. This note names no individuals and quotes no one.

## What people mean by taste

- **Taste shows up as decisions.** The most repeated explanation of generic output was that nothing forced a decision, so the result falls back to the statistical average of everything the model has seen.
- **Vocabulary resists the average.** People who can name what they want (a direction, a scale, a reference) get specific results from the same tools. People who can't name it get the default.
- **References beat rule files.** Demonstrations that compared the same prompt with and without real references were persuasive. Several builders said piling on rule files did not give them taste, but grounding the work in trusted references did.
- **Some reject the word.** A vocal minority called "taste" a lazy word and argued that craft and decision-making are what matter. The skill takes that seriously and speaks in decisions and craft terms in its own reports.

## The patterns people named

The list was consistent across many authors:

| Pattern | What the skill does with it |
| --- | --- |
| Purple-to-blue gradients on backgrounds, buttons and text | Signal, read in context |
| One default sans on everything | Signal, read in context |
| Cards inside cards; rows of identical icon cards; emoji on feature cards | Signal |
| Glass panels and neon glow on near-black as the default dark mode | Signal |
| Bounce or hover motion on everything | Constraint (motion limits) |
| Gradient-filled headline or metric text | Constraint |
| Generic landing copy that fits any product | Purpose lens |
| Too many hand-picked greys; tinted near-black; stock grey ramps as the whole palette | Color lens, routed to `foundations` |
| Cream canvas with a terracotta accent as the new "tasteful" default | Anti-overcorrection |
| Elaborate features while basic alignment and line spacing stay broken | Fundamentals before decoration |
| Each new screen invents its own design, so a flow drifts | Coherence across screens |
| Untouched default component themes | Signal: a match to defaults is a question |

## Where people disagreed

- **The fix becomes the next template.** Commentators predicted that a "taste model" or any fixed anti-slop look would become recognizable within weeks. The cream and terracotta palette is already an example.
- **Styles are not banned.** Minimalism, Swiss, brutalism, bento and glass were all defended as legitimate when chosen on purpose. What people objected to was a style that appears by reflex, whatever the product.
- **Craft purism versus AI editing.** Some rejected AI-made design outright. Most took a middle position: deliberate direction plus working fundamentals separates good output from generic output, whoever or whatever produced it.

## What changed in Sketchbook

These changes landed in `harness/templates/agent-catalog/design-refiner/` in December 2026:

- **Reflex test.** Every signal is checked with "what decision produced this?" before it becomes a finding (`references/taste-lenses.md`).
- **Fundamentals first.** Alignment, spacing and line height come before any new effect, and the skill never proposes an effect to rescue broken basics (`SKILL.md`, impact order).
- **Coherence across screens.** The critic checks that the same parts keep the same anatomy across a flow (`agents/design-critic.md`).
- **Direction vocabulary.** Named directions with markers and failure modes, so a brief can say what it is aiming for and a review can check it (`references/directions.md`).
- **Hard limits for motion and emphasis** (`references/constraints.md`).
- **Corrective looks guarded.** The cream and terracotta reflex, and our own suggestions repeating across projects, are listed under anti-overcorrection.
- **Claimed directions are checked.** A brief that claims a deliberate direction is judged by the visual evidence for that direction, not by the quality of the copy (`agents/design-critic.md`).

The eval cases behind these rules are in [skill-evals](skill-evals/README.md).
