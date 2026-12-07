# Sources

This skill's judgment is synthesized from public design guidance and the project's own design-system conventions. It links to ideas rather than copying their text.

## Design principles

- [Square One](https://squareone.fyi/) — foundational principles for composition, typography, Gestalt grouping and motion, with procedures for creating and reviewing design. Its useful contributions here: purpose and focal points first, hierarchy and reading order, limited scales, one design axis at a time, accessibility and legibility above visual interest, and the warning that a broken pattern should be intentional.
- Practical Typography and NN/g articles referenced by Square One for type measure, leading, case, alignment and legibility.

## Anti-generic review

- [Anti Web Slop guides](https://antiwebslop.com/guias) — field notes from auditing generated websites. Its useful contributions here: slop is a cluster of unexamined decisions, the most reliable signal is untouched framework defaults, content specificity and real evidence matter more than color, invented social proof is a blocker, and refinement has an impact order from content to metadata. It also documents newer generic styles (neutral gray plus one accent; cream, serif and sage; eyebrow labels), which is why this skill guards against replacing one template with another.
- [Impeccable](https://impeccable.style/) (Apache-2.0) and its derived implementations — focused targets, refinement preserving the existing design versus redesign replacing it, a craft floor of quality checks, detector rules as prompts rather than verdicts, context files for product and system intent, and bounded finish reviews.
- UX Agent plugin guidance — live/static/hybrid evidence, fresh-context criticism, preserve-what-works, and the precedence of explicit user decisions over generic rules.

## Critique discipline

- [ibelick/skills](https://github.com/ibelick/skills) (MIT) — especially `improve-ui`'s three-proof finding gate (rule, render path, correction), the falsification pass before reporting, the cap on findings, and honest check reporting. Its useful contributions here: search results and repetition are candidates, not findings; a finding names the rule violated, where it renders, and one exact fix; and "no supported findings" is a valid result.
- [Shift Nudge / nudge skill](https://shiftnudge.com/skill) (free to share unchanged; ideas referenced, no text vendored) — critique discipline: order before style, only what is visible, estimation honesty on screenshots ("looks lighter than 4.5:1 (estimate)"), viewport/device assumptions, a bounded report (few facts, few questions, one ten-minute experiment), and delta reviews that judge what changed rather than re-auditing from scratch.

## Community discourse (X, December 2026)

Field research into how working designers discuss "taste" and AI-slop on X (cited here as a summary, not vendored). Its useful contributions: slop is a pattern that shows up by reflex, not a banned style; a look that recurs everywhere (statistical center, distributional convergence) means no decision was forced; "your agent never had a design" explains generic output better than model drift; anti-slop advice itself becomes a template (the cream-plus-terracotta palette is the new reflex "tasteful" default); minimalism is not automatically safe; and critique should check fundamentals before sophistication, coherence across screens before polish, and copy before decoration.

## Sketchbook conventions

- `foundations`: brand decisions and token scales, including when a scale is changed deliberately.
- `a11y-checker`: WCAG 2.2 AA checks that go beyond the basics flagged during refinement.
- `contract-author` and `component-builder`: component intent, parity and implementation.
- `spec/decisions/DECISIONS.md`: documented exceptions and deliberate defaults.

No third-party text is vendored here. When a specific rule matters, follow the link above and apply it in the project's context.
