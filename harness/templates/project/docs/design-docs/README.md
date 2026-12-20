# Design docs: how Sketchbook documents itself in a design tool

Use this guide to find where Sketchbook gets the pages, tokens, and copy that appear in a design file. Change the source, then render the design file with your adapter. To set up Figma, follow the [design file guide](https://sketchbook-docs.vercel.app/concepts/design-file/). The Storybook output UI is specified in `storybook.md`.

## The four rules

1. **One skeleton.** Every doc is `Header + Body` inside one root container (`anatomy.md`).
2. **Layout is declared, never dragged.** Every region is a stack or a row with a gap, padding and a sizing rule. No absolute positions except the pattern inside the Header.
3. **Tokens, never literals.** Every fill, stroke, text color, radius, gap and padding names a semantic token from `spec/tokens/interface.json`. A hex or a px value in a doc is a bug (it will not re-theme).
4. **The repo is the source, built through the harness.** Content comes from `spec/` (contracts, tokens, decisions) and the doc shell itself is data in `spec/design-docs.json` (regions, token roles, spans, header pattern). Renderers (`harness/adapters/design/<tool>/`) read these through the harness libraries (`harness/lib/tokens.mts`, the standards resolver) and never type a value or a sentence. A doc in a design file is an output; edit the spec and re-render. These markdown files are the readable, tool-agnostic view of the same shell; a check keeps their token names real.

## File map

| File | Answers |
| --- | --- |
| `anatomy.md` | What does one doc look like, region by region? |
| `pages.md` | How is a whole design file organised and named? |
| `foundations.md` | How is each foundation (color, type, spacing, radius, elevation) shown? |
| `components.md` | How is a component documented, from which sources, and how is it read without a design tool (`sketchbook docs <component>`)? |
| `patterns.md` | How is a pattern kit drawn from its layout, and how is it checked against Storybook (`sketchbook sync compare`)? |
| `storybook.md` | How does the Storybook output UI present foundations, components, patterns and contracts? |
| `themes.md` | Which axes switch (mode, shape, density) and how to prove they work? |
| `tool-mapping.md` | What is each concept called in Figma and code, and the Figma rules for collections and modes? |
| `reference-android-kit.md` | Where do the proportions come from (the Android UI Kit we studied)? |
| `progress.md` | Generated Figma sync progress (`sketchbook sync progress`). |
| `parity.md` | Generated pattern parity report (`sketchbook sync compare --ingest`). |

## Ecosystem overview

`spec/` is the source. Design files, the CLI, Storybook and the docs site are outputs.

```text
┌─ Sketchbook sources and outputs ───────────────────────────────────────────┐
│ spec/  contracts, tokens, registry, decisions, design-docs.json            │
│ │                                                                          │
│ ├── spec/design-docs.json     doc shell: regions, token roles, page flow   │
│ │     │                                                                    │
│ │     ├── design file         adapter draws Guide, Foundations, Components │
│ │     └── sketchbook docs     CLI prints the same blueprint as text        │
│ │                                                                          │
│ ├── src/ + .storybook/        Storybook output UI (storybook.md)           │
│ │                                                                          │
│ └── apps/docs/                Docs site; Storybook at /storybook/          │
└────────────────────────────────────────────────────────────────────────────┘
```

| Source | Output |
| --- | --- |
| `spec/design-docs.json` + contracts + tokens | Design-file docs and `sketchbook docs <component>` |
| `src/components/`, `src/stories/`, `src/patterns/`, `.storybook/` | Storybook preview |
| `apps/docs/` | Public docs site; the reference Storybook publishes at `/storybook/` |

## Notation legend

Wireframes use aligned Unicode box-drawing at 78 columns. Drawings stay structural: they name regions, instances and tokens. They do not fake color, radius or shadow.

```text
┌─ Header ───────────────────────────────────────────────────────────────────┐
│ Name                                                                       │
│ Definition                                                                 │
└────────────────────────────────────────────────────────────────────────────┘
```

```text
┌─ Color ───────────────┐  ┌─ Type ────────────────┐  ┌─ Space ──────────────┐
│ [swatch] primary      │  │ heading-1 sample      │  │ [bar] stack.md       │
└───────────────────────┘  └───────────────────────┘  └──────────────────────┘
```

```text
button
├── icon-start
├── spinner
└── label
```

| Mark | Meaning |
| --- | --- |
| `┌─┐ │ └─┘ ├─┤` | A named region. The title sits on the top edge. |
| `[inst]` | A real library instance, never a drawing of one. |
| `[swatch]` | A color sample bound to a color token. |
| `[bar]` | A spacing ruler whose length is the spacing token. |
| `(o name  value)` | A tag. The `o` appears only on color tokens. |
| `n/a` | An excluded matrix cell. The cell keeps its place so rows and columns line up. |
| `Beta` `Draft` `Deprecated` | Lifecycle status. Stable components carry no sidebar pill. |
| `├── └── │` | Anatomy or region tree. |
| `{field}` | Filled from the spec, for example `{contract.summary}`. |

Layout parameters sit in a table under each wireframe, not inside the borders.

| Key | Meaning |
| --- | --- |
| `stack v` / `stack h` | Children top to bottom, or left to right. |
| `gap` | Space between children; a `space.*` token. |
| `pad` | Inner padding; a `space.*` token. |
| `w=fill` / `h=hug` | Take remaining space, or shrink to content. |
| `span a/b` | A fraction of `layout.grid.columns`. |
| `docs.width` | The one file-level width from `harness.config.json`. |
| `grid` | `layout.grid.columns` tracks with `layout.grid.gutter`. |
| `fill` / `stroke` / `radius` | Color, border and radius tokens. |
| `text` | A `text-style.<role>` composite and a color token. |

- A region without a layout row in the table is a leaf (text, shape, instance).
- `wrap` lets a row flow onto new lines.
- There is no fixed-px form on purpose. The only absolute is `adapters.design.docs.width`.

## Using this with a new tool

1. Read `tool-mapping.md` and note any limit listed for your tool.
2. Create the token structure first (`themes.md`): sets/collections, then the Mode, Shape and Density switches.
3. Build the doc shell once (`anatomy.md`), then pages (`pages.md`), then fill each page from its file.
4. Prove it (`themes.md`, "Proof"): cycle every combination and compare resolved values with the spec.
5. Add what you learned to the "known limits" of your tool in `tool-mapping.md`.
