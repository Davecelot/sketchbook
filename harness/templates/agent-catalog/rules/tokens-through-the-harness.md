# Rule: tokens through the harness

- Foundations change in `brand.config.json` (a `preset` or `custom` value) or with `sketchbook tokens`; let the generator rebuild. The `foundations` skill drives this. Never edit `spec/tokens/foundation/*` or `generated/**` by hand: a foundation hand edit fails G1 until `sketchbook tokens rebuild` records it; it is then kept, but flagged as an override (check exits 2) that no longer follows its preset — resolve it into `brand.config` or record why it stays.
- Semantic files (`spec/tokens/semantic/*`) belong to the team: change values freely. **Renames** go through `sketchbook tokens rename`: semantic tokens are an interface (`spec/tokens/interface.json`) that contracts, stories, specs and `.storybook` depend on, and a rename by hand breaks them silently.
- `spec/tokens/brand-links.json` declares which semantic tokens follow the brand: unlink a token by removing its link, not by overwriting its value.
- Token imports are proposals; apply them only after review. Preview with `--dry-run`, and close a change with `sketchbook tokens diff` and `sketchbook check`.
