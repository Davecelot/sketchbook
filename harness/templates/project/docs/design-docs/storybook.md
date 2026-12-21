# Storybook output UI

This file registers the Flagship Storybook Blueprint, the Living Contract Specimen. Storybook is the reference look of the library. The design file must match it. Implement this spec in `.storybook/`, stories and pattern kits; do not invent a second visual language.

The chrome is quiet paper and ink: hairline rules, generous space, monospace only for token names, CSS variables, version chips and anatomy trees. Live components and tokens are the visual subject. Spacing follows a 4px grid, with 2px only as the finer step. Text stays at 12px or larger. Roundness grows outward, never inward. Shadows appear only on genuinely floating elements. Hierarchy comes from scale, weight and space before borders. No emoji, no eyebrow labels, no cards nested inside cards, no purple or neon gradients, no glassmorphism, no blobs.

Every count, status, token, contrast pair, keyboard binding and Do / Don't rule comes from `spec/registry.json`, `spec/components/*/contract.json`, `spec/components/*/contract.md` and `spec/tokens/contrast.json`.

Check D3 currently validates the design-file view (`README`, `anatomy`, `pages`, `foundations`, `components`, `themes`, `tool-mapping`, `reference-android-kit`) and `spec/design-docs.json`. That JSON remains the design-file shell. Storybook chrome tokens are named here as semantic tokens so a later rename still has one vocabulary; they are not copied into `spec/design-docs.json`.

## Manager chrome

```text
┌─ Storybook manager ────────────────────────────────────────────────────────┐
│ ┌─ Toolbar ──────────────────────────────────────────────────────────────┐ │
│ │ [inst] Brand mark  Sketchbook  0.15.0                                  │ │
│ │ Mode  Brand preset  Direction  Viewport  Background                    │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ Sidebar ────────────────┐  ┌─ Preview canvas ─────────────────────────┐ │
│ │ Welcome                  │  │ story or docs page                       │ │
│ │ Foundations              │  │ light/dark parity with chrome            │ │
│ │ Components               │  │ brand preset re-skins primary live       │ │
│ │ │   Actions              │  └──────────────────────────────────────────┘ │
│ │ │   Inputs               │                                               │
│ │ │   Layout               │                                               │
│ │ │   Navigation           │                                               │
│ │ │   Feedback             │                                               │
│ │ │   Data Display         │                                               │
│ │ Patterns                 │                                               │
│ │ │   Overview             │                                               │
│ │ Contracts                │                                               │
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
| Status pill | `font.size.caption`, fill `color.muted`, radius `radius.pill`; only when status is not `stable` |

True light/dark parity: Mode switches manager chrome and preview canvas together. A light sidebar beside a dark canvas, or the reverse, is a defect.

Toolbar controls:

| Control | When | Effect |
| --- | --- | --- |
| Mode | always | `Light` or `Dark`; sets `data-theme` on the preview root |
| Brand preset | always | `Atelier Sienna` (default), `Civic Slate`, `Forest Ink`, `Signal Cobalt`; sets `data-brand-preset` and remaps `--sb-color-primary` plus the brand ramp from existing foundation tokens |
| Direction | always | `LTR` or `RTL`; sets `dir` on the preview root |
| Viewport | always | `Desktop 1280`, `Tablet 768`, `Mobile 390` |
| Background | always | `Paper` (`color.background`), `Muted` (`color.muted`), `Ink` (`color.foreground`) |

The project template lockup uses `package.json` `name` and `version` and omits the Sketchbook icon, which init does not copy. This repository keeps the Sketchbook mark, the name Sketchbook and the version chip.

The addons panel stays collapsed on `Welcome`, `Contracts`, `Foundations/*` and `Patterns/*`, including `Patterns/Overview`. The preview canvas fills the remaining viewport. The panel-hide match is anchored to `/story/` and `/docs/` paths whose story id starts with `welcome--`, `contracts--`, `foundations-` or `patterns-`.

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
├── Overview
├── Dashboard
├── Data Table
├── Docs Article
├── Form States
├── Onboarding
├── Profile
├── Settings
└── Sign In
Contracts
```

| Group | Components |
| --- | --- |
| Actions | Button, Button Group, Toggle, Toggle Group |
| Inputs | Checkbox, Radio Group, Switch, Input, Textarea, Native Select, Field, Input Group, Label, Slider |
| Layout | Card, Aspect Ratio, Separator, Scroll Area, Direction, Sidebar |
| Navigation | Tabs, Accordion, Collapsible, Breadcrumb, Pagination, Command, Dialog |
| Feedback | Alert, Empty, Spinner, Progress, Skeleton |
| Data Display | Badge, Kbd, Avatar, Item, Table, Typography |
| Patterns | Overview, Dashboard, Data Table, Docs Article, Form States, Onboarding, Profile, Settings, Sign In |

Sidebar status pills appear only for non-stable states read from `spec/registry.json`: `Beta`, `Draft`, `Deprecated`. Stable components carry no Stable badge. Lifecycle status appears once, in the doc header.

The entry route is Welcome. Storybook does not cold-open on Accordion.

## Welcome page

```text
┌─ Welcome ──────────────────────────────────────────────────────────────────┐
│ Sketchbook                                                                 │
│ Contract-first design system engine.                                       │
│ v0.15.0 · 14 Foundations · 38 Components · 8 Pattern Kits · verified       │
│ [Explore Components]  [Read Contracts]                                     │
│ ┌─ One Source workbench ─────────────────────────────────────────────────┐ │
│ │ drafting stage                                                         │ │
│ │ [inst] live mini-app                                                   │ │
│ │ preset  radius 0 / 6 / 12     --sb-color-primary  --sb-radius-control  │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ Foundations ────────────────────┐  ┌─ Components ─────────────────────┐ │
│ │ ramp strip + Aa                  │  │ live control cluster             │ │
│ └──────────────────────────────────┘  └──────────────────────────────────┘ │
│ ┌─ Patterns ───────────────────────┐  ┌─ Contracts ──────────────────────┐ │
│ │ miniature KPI preview            │  │ monospace invariant              │ │
│ └──────────────────────────────────┘  └──────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘
```

| Region | Layout |
| --- | --- |
| page | `stack v`, max width 1120px, gap `space.stack.lg`, pad `space.inset.spacious`, fill `color.background` |
| title | display title only; the brand mark and version chip stay in the toolbar |
| thesis | one line, text `lead`, `color.muted-foreground` |
| telemetry | one hairline ledger; counts from `spec/registry.json`, foundation pages and the 8 kits |
| actions | `Explore Components` primary, `Read Contracts` secondary |
| workbench | one stage, fill `color.muted`, hairline `color.border`; live components, not images |
| readout | `font.family.code`, `font.size.caption`; names the active custom properties |
| directory | 2×2, gap `layout.grid.gutter`; each tile is a link with one real miniature specimen, not a nested card stack |

The telemetry line uses the real registry count, the real foundation page count and the 8 pattern kits. Jump targets:

| Tile | Specimen | Destination |
| --- | --- | --- |
| Foundations | brand ramp strip and `Aa` type scale | Foundations / Color |
| Components | live Button, Input, Switch, Badge | Components / Actions / Button docs |
| Patterns | miniature Dashboard KPI row | Patterns / Overview |
| Contracts | one contract invariant in monospace | Contracts overview |

The workbench reacts to Mode and Brand preset. Its inline controls switch the same presets and radius `0`, `6` and `12`.

## Preview-first component docs

```text
┌─ Component docs: Button ───────────────────────────────────┬─ On this page ┐
│ Button                                                     │ Specimen      │
│ The control people press to do one thing now.              │ Matrix        │
│ stable    contract.md                                      │ Tokens        │
│ ┌─ Specimen plate ───────────────────────────────────────┐ │ Usage         │
│ │                    [inst] Button                       │ │ Keyboard      │
│ │ Code                                                   │ │               │
│ └────────────────────────────────────────────────────────┘ │               │
│ ┌─ Variant × state ──────────────────────────────────────┐ │               │
│ │ Variant | Default | Hover | Focus | Disabled | Loading │ │               │
│ │ Primary | [inst]  | [inst]| [inst]| [inst]   | [inst]  │ │               │
│ └────────────────────────────────────────────────────────┘ │               │
│ ┌─ Tokens ───────────────────────────────────────────────┐ │               │
│ │ [swatch] button.default.bg   --sb-button-default-bg    │ │               │
│ └────────────────────────────────────────────────────────┘ │               │
│ ┌─ Do ──────────────────────┐  ┌─ Don't ─────────────────┐ │               │
│ │ Start labels with a verb. │  │ Use "OK" or "Click here"│ │               │
│ └───────────────────────────┘  └─────────────────────────┘ │               │
│ Keyboard  [Enter] activate   [Space] activate              │               │
│ Controls                                                   │               │
└────────────────────────────────────────────────────────────┴───────────────┘
```

| Order | Content |
| --- | --- |
| 1 | Title, one-line summary from the contract |
| 2 | Quiet lifecycle status and a contract link |
| 3 | Centered hero stage in one specimen plate, with a collapsed code drawer |
| 4 | Variant × state matrix from `contract.variantMatrix` and `contract.states` |
| 5 | Token table from `contract.tokens`, with live value and copy |
| 6 | Do / Don't pairs parsed from `contract.md` |
| 7 | Keyboard keys as `sb-kbd` and ARIA notes from `contract.accessibility` |
| 8 | Controls / Props table |
| 9 | Anatomy tree and collapsed `contract.md` |

| Canvas | Tokens |
| --- | --- |
| frame | fill `color.card`, stroke `color.border` `border-width.default`, radius `radius.surface`, pad `space.inset.md` |
| hero | centered in the plate; the live primary instance, not a left-aligned speck |
| grid heads | fill `color.muted`, text `font.size.control` `color.foreground` |
| hairline | `color.border`, `border-width.default` |
| `n/a` cell | fill `color.muted`, text `font.size.caption` `color.muted-foreground` |
| Do rule | `2px` top rule, `color.primary` |
| Don't rule | `2px` top rule, `color.danger` |

Storybook's docs table of contents sits on the right. The variants grid has explicit row and column headers. Excluded combinations stay visible as `n/a`. Hover and focus use deterministic preview attributes; Button is the first component whose styles honor `data-preview="hover"` and `data-preview="focus"`. Other components still show Disabled and Loading when those states exist, and Hover / Focus fall back to the default rendering until their styles add the same preview attributes. Do / Don't copy is taken only from `contract.md`. When a component has no Do / Don't section, the pair block is omitted. Raw contract prose never sits above the preview.

## Foundations gallery

Samples sit above the fold. Explanatory prose sits below. Every swatch or token tile is click-to-copy. A transient pill reads `Copied --sb-…`. There is no separate Copy button on each tile.

```text
┌─ Foundations: Color ───────────────────────────────────────────────────────┐
│ ┌─ Semantic roles and contrast ──────────────────────────────────────────┐ │
│ │ Light                         Dark                                     │ │
│ │ foreground on background      16.10:1  AAA                             │ │
│ │ primary-foreground on primary  7.20:1  AAA                             │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ Ramps ────────────────────────────────────────────────────────────────┐ │
│ │ neutral  [50][100][200]...                                             │ │
│ │ brand    [50][100][200]...                                             │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ Explanatory prose sits below the samples.                                  │
└────────────────────────────────────────────────────────────────────────────┘
```

```text
┌─ Foundations: Typography ──────────────────────────────────────────────────┐
│ ┌─ Editable specimen ────────────────────────────────────────────────────┐ │
│ │ [ Contract-first components built from one source ]                    │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ Ledger ───────────────────────────────────────────────────────────────┐ │
│ │ heading-1   36px / 2.25rem   600   1.2                                 │ │
│ │ body        16px / 1rem      400   1.5                                 │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ Explanatory prose sits below the scale.                                    │
└────────────────────────────────────────────────────────────────────────────┘
```

```text
┌─ Foundations: Icons ───────────────────────────────────────────────────────┐
│ Size 16 / 20 / 24     color                                                │
│ ┌─ search ───────────────────────────────────────────────────────────────┐ │
│ │ [icon] search                                                          │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ Click copies the icon name. Shift-click copies the SVG.                    │
└────────────────────────────────────────────────────────────────────────────┘
```

```text
┌─ Foundations: Motion ──────────────────────────────────────────────────────┐
│ Durations side by side, each with Play                                     │
│ Easings, each with a curve drawing and Play                                │
│ Reduced motion jumps to the end state.                                     │
└────────────────────────────────────────────────────────────────────────────┘
```

| Sample | Binding |
| --- | --- |
| contrast matrix | every pair in `spec/tokens/contrast.json`; Light and Dark side by side; ratio plus `AA` or `AAA` |
| swatch | fill = the color token; height `size.media.lg`; stroke `color.border`; click copies the CSS variable |
| type row | editable specimen, then `px / rem / weight / line-height` |
| icon tile | size `16 / 20 / 24` and a color control; click copies the name |
| motion | duration replay and easing curve SVG; `prefers-reduced-motion` skips the movement |
| copy feedback | pill `Copied --sb-…` for 1200ms; `150ms ease-out`; reduced motion skips the transition; `aria-live="polite"` |

The contrast verdict cell stays on one line. A wrapping `Pass` label is a defect.

## Patterns and the flagship Dashboard

The eight kits share one shell: `dashboard`, `data-table`, `docs-article`, `form-states`, `onboarding`, `profile`, `settings`, `sign-in`. `Patterns/Overview` is the index.

```text
┌─ Patterns / Overview ──────────────────────────────────────────────────────┐
│ ┌─ Dashboard ──────────┐  ┌─ Data Table ─────────┐                         │
│ │ miniature live kit   │  │ miniature live kit   │                         │
│ └──────────────────────┘  └──────────────────────┘                         │
│ ┌─ Docs Article ───────┐  ┌─ Form States ────────┐                         │
│ │ miniature live kit   │  │ miniature live kit   │                         │
│ └──────────────────────┘  └──────────────────────┘                         │
└────────────────────────────────────────────────────────────────────────────┘
```

| Overview | Layout |
| --- | --- |
| grid | 2 columns, gap `space.stack.lg` |
| tile | one hairline frame, live miniature of the kit, title and summary from the kit |
| link | the tile opens that kit's Default story |

```text
┌─ Patterns shell ───────────────────────────────────────────────────────────┐
│ Composed from  Button  Card  Input  Table                                  │
│ ┌─ Nav ──────────┐  ┌─ Screen ───────────────────────────────────────────┐ │
│ │ kit list       │  │ [inst] composed kit                                │ │
│ └────────────────┘  └────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘
```

| Shell | Tokens |
| --- | --- |
| screen | fill `color.background`, text `color.foreground` |
| nav | fill `color.sidebar`, hairline `color.sidebar-border` |
| composed-from | `font.size.caption`; each name links to that component's docs |
| gap | `space.stack.lg` |
| pad | `space.inset.surface` |

Viewport presets reflow the framed kit. The addons panel stays collapsed, so the kit fills the canvas.

Dashboard structure: left sidebar nav for top-level workspace sections (`Dashboard`, `Customers`, `Orders`, `Settings`), top bar, strict 4-up KPI grid, then `sb-tabs` for sub-views inside the active screen. Sidebar and tabs do not repeat the same items. Customers uses the real interactive data-table kit.

```text
┌─ Patterns / Dashboard ─────────────────────────────────────────────────────┐
│ ┌─ Nav ────────────┐  ┌─ Main ───────────────────────────────────────────┐ │
│ │ Dashboard        │  │ ┌─ Top bar ────────────────────────────────────┐ │ │
│ │ Customers        │  │ │ Workspace        [inst] Avatar               │ │ │
│ │ Orders           │  │ └──────────────────────────────────────────────┘ │ │
│ │ Settings         │  │ ┌─ KPI ───┐ ┌─ KPI ───┐ ┌─ KPI ───┐ ┌─ KPI ───┐  │ │
│ └──────────────────┘  │ │ Revenue │ │ Users   │ │ Orders  │ │ Refunds │  │ │
│                       │ └─────────┘ └─────────┘ └─────────┘ └─────────┘  │ │
│                       │ ┌─ Tabs ───────────────────────────────────────┐ │ │
│                       │ │ Overview | Reports                           │ │ │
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
| KPI grid | gap `space.stack.lg`; each KPI is one `sb-card`; values share one baseline |
| tabs | `sb-tabs` switches sub-views of the active screen; it does not repeat the sidebar items |
| Customers screen | hosts the data-table pattern |

## Publishing and ownership

The reference Storybook publishes at `/storybook/` on the docs site.

| Surface | Owner | Notes |
| --- | --- | --- |
| `docs/design-docs/storybook.md` | team (`docs/**`) | this spec |
| `.storybook/preview.ts`, `.storybook/main.ts` | shared | seeded by `sketchbook init` from `harness/templates/project/.storybook/` |
| `.storybook/manager.ts`, `.storybook/manager-head.html` | shared | seeded from `harness/templates/project/.storybook/`; the template lockup stays brand-neutral |
| `src/components/`, `src/patterns/`, `src/stories/` | team | stories and kits |
| `harness/**`, checks, CLI | harness | `sketchbook upgrade` replaces these |
| `apps/docs/` | reference docs site | publishes `/storybook/` for the reference library |

An installed project such as `civic-ds` receives the template `.storybook/` files, including manager chrome, its own stories, and team-owned docs. It does not receive this repo's `apps/docs/` site. After init, `.storybook/**` is shared: upgrade reports drift and does not overwrite local edits. Harness-owned files refresh on upgrade. Team-owned files stay put.

The Living Contract Specimen implements this chrome, the Welcome cover, the component specimen sheet, the foundations plates, the patterns overview, and the flagship Dashboard screen.
