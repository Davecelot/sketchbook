# Storybook output UI

This file registers the Showcase Upgrade for the Storybook preview. Storybook is the reference look of the library. The design file must match it. Implement this spec in `.storybook/`, stories and pattern kits; do not invent a second visual language.

The chrome is quiet paper and ink: hairline rules, generous space, monospace only for token names, CSS variables, version chips and anatomy trees. Live components and tokens are the visual subject. No emoji, no eyebrow labels, no cards nested inside cards.

Check D3 currently validates the design-file view (`README`, `anatomy`, `pages`, `foundations`, `components`, `themes`, `tool-mapping`, `reference-android-kit`) and `spec/design-docs.json`. That JSON remains the design-file shell. Storybook chrome tokens are named here as semantic tokens so a later rename still has one vocabulary; they are not copied into `spec/design-docs.json`.

## Manager chrome

```text
┌─ Storybook manager ────────────────────────────────────────────────────────┐
│ ┌─ Toolbar ──────────────────────────────────────────────────────────────┐ │
│ │ [inst] Brand mark  Sketchbook  0.15.0    Mode  Brand  Direction        │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ Sidebar ────────────────┐  ┌─ Preview canvas ─────────────────────────┐ │
│ │ Welcome                  │  │ story or docs page                       │ │
│ │ Foundations              │  │ light/dark parity with chrome            │ │
│ │ Components               │  └──────────────────────────────────────────┘ │
│ │   Actions                │                                               │
│ │   Inputs                 │                                               │
│ │   Layout                 │                                               │
│ │   Navigation             │                                               │
│ │   Feedback               │                                               │
│ │   Data Display           │                                               │
│ │ Patterns                 │                                               │
│ └──────────────────────────┘                                               │
└────────────────────────────────────────────────────────────────────────────┘
```

| Region | Tokens |
| --- | --- |
| Manager fill | `color.sidebar` light and dark |
| Manager text | `color.sidebar-foreground` |
| Hairline | `color.sidebar-border`, `border-width.default` |
| Preview canvas | `color.background`, text `color.foreground` |
| Brand mark | `[inst]` of the brand icon, size `size.icon.lg` |
| Version chip | `font.family.code`, `font.size.caption`, fill `color.muted`, radius `radius.pill` |
| Toolbar gap | `space.stack.md` |
| Sidebar pad | `space.inset.md` |

True light/dark parity: Mode switches manager chrome and preview canvas together. A light sidebar beside a dark canvas, or the reverse, is a defect.

Toolbar controls:

| Control | When | Effect |
| --- | --- | --- |
| Mode | always | `light` or `dark`; sets `data-theme` on `<html>` |
| Brand | only when `brands/*.brand.json` exist | `default` plus each brand; sets `data-brand` |
| Direction | always | `ltr` or `rtl`; sets `dir` on the preview root |

Lockup: brand mark, then the product name in the body family, then the quiet monospace version chip. The version is `package.json` `version`.

## Sidebar taxonomy

```text
Welcome
Foundations
Components
├── Actions
├── Inputs
├── Layout
├── Navigation
├── Feedback
└── Data Display
Patterns
```

| Group | Components |
| --- | --- |
| Actions | Button, Button Group, Toggle, Toggle Group |
| Inputs | Checkbox, Radio Group, Switch, Input, Textarea, Native Select, Field, Input Group, Label, Slider |
| Layout | Card, Aspect Ratio, Separator, Scroll Area, Direction, Sidebar |
| Navigation | Tabs, Accordion, Collapsible, Breadcrumb, Pagination, Command |
| Feedback | Alert, Empty, Spinner, Progress, Skeleton |
| Data Display | Badge, Kbd, Avatar, Item, Table, Typography |
| Patterns | Dashboard, Data Table, Docs Article, Form States, Onboarding, Profile, Settings, Sign In |

Sidebar status pills appear only for non-stable states: `Beta`, `Draft`, `Deprecated`. Stable components carry no green Stable badge. Lifecycle status appears once, in the doc header.

The entry route is Welcome. Storybook does not cold-open on Accordion.

## Welcome page

```text
┌─ Welcome ──────────────────────────────────────────────────────────────────┐
│ [inst] Brand mark   Sketchbook   0.15.0                                    │
│ Contract-first design system engine.                                       │
│ ┌─ Specimen strip ───────────────────────────────────────────────────────┐ │
│ │ [inst] Button [inst] Input [inst] Switch [inst] Badge                  │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ Foundations ────────────────────┐  ┌─ Components ─────────────────────┐ │
│ │ tokens, type, space              │  │ live previews                    │ │
│ └──────────────────────────────────┘  └──────────────────────────────────┘ │
│ ┌─ Patterns ───────────────────────┐  ┌─ Contracts ──────────────────────┐ │
│ │ eight kits                       │  │ spec sources                     │ │
│ └──────────────────────────────────┘  └──────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘
```

| Region | Layout |
| --- | --- |
| page | `stack v`, gap `space.stack.lg`, pad `space.inset.spacious`, fill `color.background` |
| lockup | `stack h`, gap `space.stack.md` |
| thesis | one line, text `lead`, `color.muted-foreground` |
| specimen strip | `stack h wrap`, gap `space.stack.md`; real Lit instances, not images |
| jump grid | 2×2, gap `layout.grid.gutter`; each cell is a link, not a nested card stack |

The specimen strip renders live `sb-button`, `sb-input`, `sb-switch` and `sb-badge`. Jump targets: Foundations, Components, Patterns, Contracts.

## Preview-first component docs

```text
┌─ Component docs: Button ───────────────────────────────────────────────────┐
│ Button                                                                     │
│ Triggers an action.                                                        │
│ stable    contract.md                                                      │
│ ┌─ Live canvas ──────────────────────────────────────────────────────────┐ │
│ │ [inst] Button   interactive preview                                    │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ Controls ─────────────────────────────────────────────────────────────┐ │
│ │ variant   size   disabled   loading                                    │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ Variants ─────────────────────────────────────────────────────────────┐ │
│ │ Variant / Size | Medium | Small | Icon                                 │ │
│ │ Primary        | [inst] | [inst]| [inst]                               │ │
│ │ Link           | [inst] | [inst]| n/a                                  │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ Anatomy                                                                    │
│ button                                                                     │
│ ├── icon-start                                                             │
│ ├── spinner                                                                │
│ └── label                                                                  │
│ ┌─ Contract ─────────────────────────────────────────────────────────────┐ │
│ │ collapsed disclosure: full contract.md                                 │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘
```

| Order | Content |
| --- | --- |
| 1 | Title, one-line summary from the contract |
| 2 | Quiet lifecycle status and a contract link |
| 3 | Framed live canvas, above the fold |
| 4 | Interactive controls |
| 5 | Labeled `matrixOf` variants grid |
| 6 | Anatomy tree and concise usage |
| 7 | Collapsed disclosure, or a link, to full `contract.md` |

| Canvas | Tokens |
| --- | --- |
| frame | fill `color.card`, stroke `color.border` `border-width.default`, radius `radius.surface`, pad `space.inset.md` |
| grid heads | fill `color.muted`, text `font.size.control` `color.foreground` |
| hairline | `color.border`, `border-width.default` |
| `n/a` cell | fill `color.muted`, text `font.size.caption` `color.muted-foreground` |

The variants grid has explicit row and column headers. Excluded combinations stay visible as `n/a`. Hairline rules separate cells. Raw contract prose never sits above the preview.

## Foundations gallery

Swatches, type scale and spacing rulers sit above the fold. Explanatory prose sits below. Each token name and CSS variable has a one-click `CopyChip`. Color swatches show a live contrast readout against the paired surface.

```text
┌─ Foundations: Color ───────────────────────────────────────────────────────┐
│ ┌─ Swatches ─────────────────────────────────────────────────────────────┐ │
│ │ [swatch] primary     contrast readout on the pair                      │ │
│ │ [swatch] foreground  contrast readout on the pair                      │ │
│ │ CopyChip  color.primary    --sb-color-primary                          │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ Explanatory prose sits below the samples.                                  │
└────────────────────────────────────────────────────────────────────────────┘
```

```text
┌─ Foundations: Typography ──────────────────────────────────────────────────┐
│ ┌─ Type scale ───────────────────────────────────────────────────────────┐ │
│ │ heading-1   The quick brown fox                                        │ │
│ │ body        The quick brown fox                                        │ │
│ │ CopyChip  font.size.heading-1                                          │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ Explanatory prose sits below the scale.                                    │
└────────────────────────────────────────────────────────────────────────────┘
```

```text
┌─ Foundations: Spacing ─────────────────────────────────────────────────────┐
│ ┌─ Rulers ───────────────────────────────────────────────────────────────┐ │
│ │ [bar] space.stack.sm                                                   │ │
│ │ [bar] space.stack.md                                                   │ │
│ │ [bar] space.inset.surface                                              │ │
│ │ CopyChip  space.stack.md                                               │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ Explanatory prose sits below the rulers.                                   │
└────────────────────────────────────────────────────────────────────────────┘
```

| Sample | Binding |
| --- | --- |
| swatch | fill = the color token; height `size.media.lg`; stroke `color.border` |
| contrast readout | ratio of the role on its paired surface, from `spec/tokens/contrast.json` where a pair exists |
| type row | `text-style.<role>` sample; caption names `font.size.<role>` |
| ruler | `[bar]` width = the spacing token; height `size.control.xs` |
| CopyChip | copies the token path or `var(--sb-…)`; family `font.family.code` |

## Patterns and the flagship Dashboard

The eight kits share one shell: `dashboard`, `data-table`, `docs-article`, `form-states`, `onboarding`, `profile`, `settings`, `sign-in`.

```text
┌─ Patterns shell ───────────────────────────────────────────────────────────┐
│ ┌─ Nav ──────────┐  ┌─ Screen ───────────────────────────────────────────┐ │
│ │ kit list       │  │ [inst] composed kit                                │ │
│ └────────────────┘  └────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘
```

| Shell | Tokens |
| --- | --- |
| screen | fill `color.background`, text `color.foreground` |
| nav | fill `color.sidebar`, hairline `color.sidebar-border` |
| gap | `space.stack.lg` |
| pad | `space.inset.surface` |

Dashboard structure: left sidebar nav, top bar, strict 4-up KPI grid, then Overview / Customers / Reports. Customers uses the real interactive data-table kit. Reports is a real tab, not a placeholder sentence.

```text
┌─ Patterns / Dashboard ─────────────────────────────────────────────────────┐
│ ┌─ Nav ────────────┐  ┌─ Main ───────────────────────────────────────────┐ │
│ │ Overview         │  │ ┌─ Top bar ────────────────────────────────────┐ │ │
│ │ Customers        │  │ │ Workspace        [inst] Avatar               │ │ │
│ │ Reports          │  │ └──────────────────────────────────────────────┘ │ │
│ └──────────────────┘  │ ┌─ KPI ───┐ ┌─ KPI ───┐ ┌─ KPI ───┐ ┌─ KPI ───┐  │ │
│                       │ │ Revenue │ │ Users   │ │ Orders  │ │ Refunds │  │ │
│                       │ └─────────┘ └─────────┘ └─────────┘ └─────────┘  │ │
│                       │ ┌─ Tabs ───────────────────────────────────────┐ │ │
│                       │ │ Overview | Customers | Reports               │ │ │
│                       │ │ [inst] data-table on Customers               │ │ │
│                       │ └──────────────────────────────────────────────┘ │ │
│                       └──────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘
```

```text
┌─ Dashboard at tablet ──────────────────────────────────────────────────────┐
│ ┌─ KPI ────────────────────────────┐  ┌─ KPI ────────────────────────────┐ │
│ │ Revenue                          │  │ Users                            │ │
│ └──────────────────────────────────┘  └──────────────────────────────────┘ │
│ ┌─ KPI ────────────────────────────┐  ┌─ KPI ────────────────────────────┐ │
│ │ Orders                           │  │ Refunds                          │ │
│ └──────────────────────────────────┘  └──────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘
```

```text
┌─ Dashboard at size.breakpoint.narrow ──────────────────────────────────────┐
│ ┌─ KPI ──────────────────────────────────────────────────────────────────┐ │
│ │ Revenue                                                                │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ KPI ──────────────────────────────────────────────────────────────────┐ │
│ │ Users                                                                  │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ KPI ──────────────────────────────────────────────────────────────────┐ │
│ │ Orders                                                                 │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ KPI ──────────────────────────────────────────────────────────────────┐ │
│ │ Refunds                                                                │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘
```

| Break | KPI grid |
| --- | --- |
| desktop | 4 columns |
| tablet | 2×2 |
| `size.breakpoint.narrow` and below | 1 column |

| Dashboard region | Layout |
| --- | --- |
| nav | `stack v`, fill `color.sidebar` |
| top bar | `stack h`, gap `space.stack.md`, pad `space.inset.md`, hairline `color.border` |
| KPI grid | gap `space.stack.lg`; each KPI is one `sb-card` |
| tabs | `sb-tabs`; Customers hosts the data-table pattern |

## Publishing and ownership

The reference Storybook publishes at `/storybook/` on the docs site.

| Surface | Owner | Notes |
| --- | --- | --- |
| `docs/design-docs/storybook.md` | team (`docs/**`) | this spec |
| `.storybook/preview.ts`, `.storybook/main.ts` | shared | seeded by `sketchbook init` from `harness/templates/project/.storybook/` |
| `.storybook/manager.ts`, `.storybook/manager-head.html` | reference repo today | present in this checkout; the project template does not seed them yet |
| `src/components/`, `src/patterns/`, `src/stories/` | team | stories and kits |
| `harness/**`, checks, CLI | harness | `sketchbook upgrade` replaces these |
| `apps/docs/` | reference docs site | publishes `/storybook/` for the reference library |

An installed project such as `civic-ds` receives the template `.storybook/main.ts` and `preview.ts`, its own stories, and team-owned docs. It does not receive this repo's `apps/docs/` site. After init, `.storybook/**` is shared: upgrade reports drift and does not overwrite local edits. Harness-owned files refresh on upgrade. Team-owned files stay put.

Milestone 2 implements this chrome and these pages. Milestone 3 publishes the reference Storybook at `/storybook/`. This file is the spec those milestones follow.
