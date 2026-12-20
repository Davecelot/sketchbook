# Foundations docs

One Doc (see `anatomy.md`) per foundation. Same Header and Body; only the Body sections differ. Every sample binds to its token, and every caption (`{token} . {value}`) is resolved by the harness for the active mode, never typed.

The foundations a renderer can draw are listed in its adapter (`FOUNDATION_PAGES` in `harness/lib/design/verify.mts`); adding a foundation means adding its layout here first.

## Color

```text
┌─ Doc "Color" ──────────────────────────────────────────────────────────────┐
│ Header   Name "Color"   Definition {brand color summary}                   │
│ ┌─ Section ramps ────────────────────────────────────────────────────────┐ │
│ │ ┌─ SpecimenCard "primary" ───────────────────────────────────────────┐ │ │
│ │ │ [50][100][200][300][400][500][600][700][800][900]                  │ │ │
│ │ └────────────────────────────────────────────────────────────────────┘ │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ Section "Semantic roles" ─────────────────────────────────────────────┐ │
│ │ ┌─ SpecimenCard "light" ─────────┐  ┌─ SpecimenCard "dark" ──────────┐ │ │
│ │ │ background card muted          │  │ background card muted          │ │ │
│ │ │ primary secondary              │  │ primary                        │ │ │
│ │ └────────────────────────────────┘  └────────────────────────────────┘ │ │
│ └────────────────────────────────────────────────────────────────────────┘ │
│ Section "Contrast pairs"   sample text on fill + ratio                     │
└────────────────────────────────────────────────────────────────────────────┘
```

| Key | Value |
| --- | --- |
| ramp section | grid, one SpecimenCard per ramp; row label = ramp name |
| swatch | `[swatch]` fill = foundation color step; caption = token name |
| roles | one SpecimenCard per mode from `brand.config.json` modes |
| role sample | fill `color.<role>`, text `color.<role>-foreground`, caption `{role} . {value}` |
| contrast | `spec/tokens/contrast.json`: sample text on fill + ratio |

- Ramp steps come from the ramp of the brand (`brand.config.json`, color section). The 950 step is drawn when the brand ramp includes it.
- Roles and modes come from `interface.json` (`in: "modes"`) and `brand.config.json` > `modes`.
- A swatch shows the role bound to the token for the mode that is active; the caption lists each mode's value (read from the spec per mode, so the page proves light and dark at once).

## Typography

```text
┌─ Doc "Typography" ─────────────────────────────────────────────────────────┐
│ Header   Name "Typography"   Definition {family, scale}                    │
│ ┌─ SpecimenCard "heading" ─────────┐  ┌─ SpecimenCard "body" ────────────┐ │
│ │ heading-1                        │  │ lead / body / caption             │ │
│ │ heading-2                        │  │                                  │ │
│ └──────────────────────────────────┘  └──────────────────────────────────┘ │
│ Section  InstructionCard "Scale"                                           │
└────────────────────────────────────────────────────────────────────────────┘
```

| Key | Value |
| --- | --- |
| groups | one SpecimenCard per text group, built from `font.size.*` roles |
| sample | `text-style.<role>`; caption `{role} . {size}/{line} . {weight}` |
| Scale card | typography preset summary and base size |

- Group = role prefix (`heading-*`, `body`, `lead`, `caption`, `control*`, `prose`, `large`), derived from the token names, not listed by hand.
- Each sample uses `text-style.<role>`; the caption reads size, line height and weight from the resolved tokens.

## Spacing

```text
┌─ Doc "Spacing" ────────────────────────────────────────────────────────────┐
│ Section  SpecimenCard "space.stack.*" and "space.inset.*"                  │
│ [bar]  caption {token} . {value}                                           │
└────────────────────────────────────────────────────────────────────────────┘
```

| Key | Value |
| --- | --- |
| row | one per token: `[bar]` width = the token, height `space.stack.2xs` |
| caption | `{token} . {value}` |
| live | bar width is bound, so density re-sizes the bars live |

## Radius

```text
┌─ Doc "Radius" ─────────────────────────────────────────────────────────────┐
│ Section  one SpecimenCard per radius.* token                               │
│ [sample]  caption {token} . {value}                                        │
└────────────────────────────────────────────────────────────────────────────┘
```

| Key | Value |
| --- | --- |
| sample | square, radius = the token, stroke `color.border` |
| theme | samples change with the Shape theme (`themes.md`) |

## Elevation

```text
┌─ Doc "Elevation" ──────────────────────────────────────────────────────────┐
│ Section  one SpecimenCard per elevation.* token                            │
│ [card sample]  caption {token}                                             │
└────────────────────────────────────────────────────────────────────────────┘
```

| Key | Value |
| --- | --- |
| sample | fill `color.card`, shadow = the elevation token |
| surface | SpecimenCard sits on `color.muted` so the sample reads |

## Not shown as a doc yet

Motion (`motion.*`: duration and easing have no token type in some tools; see `tool-mapping.md`), z-index, opacity, border width, icons. Add each as a Doc when a tool can bind it; until then the Guide page lists them as "in the repo only".
