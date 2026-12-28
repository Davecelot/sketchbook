# Getting started

Start in your design-system folder. Run `npx sketchbook status` to see your brand and components, then follow the steps below to make and preview your first change. To create a project, follow the [Quickstart](https://sketchbook-docs.vercel.app/start/quickstart/).

In a project created by `sketchbook init`, open `docs/harness.md` to see what init installed; this snapshot does not automatically reflect later changes. Run `npx sketchbook status` and `npx sketchbook doctor` for the current project and setup. If you selected an agent profile, confirm what your client loaded. [Agent compatibility](https://sketchbook-docs.vercel.app/concepts/agent-compatibility/)

## 1. What you are editing
| You edit | It controls | Sketchbook generates |
| --- | --- | --- |
| `brand.config.json` | every foundation (color, type, spacing, radius, density, motion …), as a preset or your own values | `spec/tokens/foundation/*` |
| `spec/tokens/semantic/*.tokens.json` | what each color or size means, per light/dark mode | `generated/**` |
| `spec/components/<name>/contract.json` + `contract.md` | a component's API, tokens, accessibility, docs | `src/components/*/*.styles.ts`, `src/index.ts` |
| `spec/decisions/DECISIONS.md` | why things are the way they are | |

## 2. Pick a starting point
Sketchbook is a first draft: start from wherever you are, and edit or redo the default. Choose a starter when you create the project. In Claude Code, `/start` can help you choose.

<!-- docs:generated:starters start -->
| Starter | For |
| --- | --- |
| `blank` | Blank — Build every component yourself, starting with an empty library. |
| `foundations` | Foundations first — Settle your tokens first and explore them in Storybook or your design file. |
| `from-codebase` | From a codebase — Audit your product CSS and review proposed foundations. The library and kits are included. |
| `import` | Import tokens — Bring existing tokens from DTCG, Tokens Studio, or CSS variables. The library and kits are included. |
| `library+kits` | Library and template kits — Start with every component and page templates you can adapt. |
| `library` (default) | Reference library — Start with a working component library and make it yours. |
| `pick` | Pick components — Choose the components you need with --components. Sketchbook includes their dependencies. |
<!-- docs:generated:starters end -->

To see what your current project contains, run `npx sketchbook status`. To open the local dashboard, install `@usesketchbook/studio` and run `npx sketchbook studio`. Studio binds `127.0.0.1` only. See the [Studio guide](https://sketchbook-docs.vercel.app/guides/studio/).

Keep the default token names if they work for you. If you have existing tokens or want to compare names on a real component, see [Choosing token names](https://sketchbook-docs.vercel.app/guides/choosing-token-names/). Setup does not require a naming choice.

## 3. Change your first foundation

Preview a primary color change and apply it when you’re ready.

```sh
npx sketchbook tokens set color.primary "#0F766E" --dry-run
npx sketchbook tokens set color.primary "#0F766E"
npx sketchbook check
```

If a color pair fails contrast, the check names the pair and suggests a passing step. Run `npx sketchbook tokens impact color.primary` to see what uses the color. See the [foundations guide](https://sketchbook-docs.vercel.app/guides/foundations/) for presets and other values you can change.

## 4. See what changed

Run `npm run storybook` and open **Foundations → Color**. Switch **Mode** in the toolbar and compare how the new color is used in light and dark.

## 5. Trace any value
```sh
npx sketchbook explain --sb-button-default-bg
npx sketchbook explain sb-input
npx sketchbook explain SB-0009
```

## 6. Add or change a component
Run `npx sketchbook add <name>` to install a reference component from the catalog, or use `npx sketchbook kits` for page templates. To design your own component, start with the contract and follow the [component guide](https://sketchbook-docs.vercel.app/guides/add-component/). Run `npx sketchbook help approve` and `npx sketchbook help evidence` to see whether your installed version can record approvals and test runs.

If you selected a shared agent profile, use `AGENT-WORKFLOWS.md` and the shared skills (`contract-author`, `component-builder`, `hammock`, `review-rangers`) under `.agents/skills/`. If you selected and activated the Claude Code integration, you can also use `/add <Name>`. A core-only project includes neither integration and can use the CLI directly.

## 7. Keep the design file in step

Download the [example Figma file](https://sketchbook-docs.vercel.app/assets/Sketchbook.fig) to explore a reference snapshot. To sync, open your own file in Figma, connect the Figma MCP, and set the target with `npx sketchbook swap design figma --file <your file key>` or the `SKETCHBOOK_FIGMA_FILE` environment variable. Run `npx sketchbook help sync` for the workflow. Check D1 reports drift for a configured target. [Figma setup](https://sketchbook-docs.vercel.app/concepts/design-file/).

## 8. Change an adapter
`npx sketchbook swap tokens plain` (no Style Dictionary), `npx sketchbook swap design none` (no design file). Both commands use your existing spec.
