<div align="center">

<img src="https://raw.githubusercontent.com/Davecelot/sketchbook/main/brand/sketchbook-icon.svg" alt="Sketchbook" width="96" height="96" />

# Sketchbook

Sketchbook is a contract-first design-system harness. You edit the spec your team owns. The Sketchbook CLI rebuilds generated outputs and runs local checks so the library, tokens, and docs stay in step.

[![CLI](https://img.shields.io/npm/v/@usesketchbook/cli?style=flat-square&labelColor=555&label=CLI&color=e07a3f)](https://www.npmjs.com/package/@usesketchbook/cli?activeTab=readme)
[![Studio](https://img.shields.io/npm/v/@usesketchbook/studio?style=flat-square&labelColor=555&label=Studio&color=3d85c6)](https://www.npmjs.com/package/@usesketchbook/studio?activeTab=readme)
[![Agent plugin](https://img.shields.io/npm/v/@usesketchbook/agent-plugin?style=flat-square&labelColor=555&label=Agent%20plugin&color=6aa84f)](https://www.npmjs.com/package/@usesketchbook/agent-plugin?activeTab=readme)
[![OpenCode plugin](https://img.shields.io/npm/v/@usesketchbook/opencode-plugin?style=flat-square&labelColor=555&label=OpenCode%20plugin&color=8e7cc3)](https://www.npmjs.com/package/@usesketchbook/opencode-plugin?activeTab=readme)
[![License](https://img.shields.io/badge/License-MIT-6aa84f?style=flat-square&labelColor=555)](https://github.com/Davecelot/sketchbook/blob/main/LICENSE)
[![Docs](https://img.shields.io/badge/Docs-sketchbook--docs.vercel.app-8e7cc3?style=flat-square&labelColor=555)](https://sketchbook-docs.vercel.app/)

</div>

## What Sketchbook is

Sketchbook gives your team a first draft of a design system you can change. The spec is the source. A component contract comes before implementation. Tokens move through the harness. Checks and tests run on your machine.

| Idea | What you do |
| --- | --- |
| **Spec as source** | Edit `brand.config.json`, semantic tokens, contracts, and the decision log. The harness rebuilds CSS, component styles, Storybook, and the design file from those files. |
| **Contract before code** | Write `contract.json` and `contract.md` for the API, tokens, and accessibility. When the planning gate is on, a person records approval before implementation starts. |
| **Tokens through the harness** | Foundation tokens hold values. Semantic tokens name how those values are used. Component tokens bind those roles to one component. |
| **Test-first local verification** | Write stories and a behavior spec from the contract. Record a failing run, then a passing run. `sketchbook check` reports drift on this machine. |

Sketchbook is the product. The Sketchbook CLI is the command-line tool. The harness is the CLI’s generators, checks, and project guidance.

## Ecosystem and packages

| Package or site | Role | README | Package | Guide |
| --- | --- | --- | --- | --- |
| [`@usesketchbook/cli`](https://www.npmjs.com/package/@usesketchbook/cli) | CLI, harness, checks, and the 38-component reference library | [Root README](https://github.com/Davecelot/sketchbook/blob/main/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/cli) | [Quickstart](https://sketchbook-docs.vercel.app/start/quickstart/) |
| [`@usesketchbook/studio`](https://www.npmjs.com/package/@usesketchbook/studio) | Optional local dashboard on `127.0.0.1` | [Studio README](https://github.com/Davecelot/sketchbook/blob/main/apps/studio/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/studio) | [Studio guide](https://sketchbook-docs.vercel.app/guides/studio/) |
| [`@usesketchbook/agent-plugin`](https://www.npmjs.com/package/@usesketchbook/agent-plugin) | MCP tools, skills, rules, commands, and edit-guard hooks for Cursor, Grok Build, and other Agent Plugins hosts | [Agent plugin README](https://github.com/Davecelot/sketchbook/blob/main/plugins/agent/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/agent-plugin) | [Agent plugin guide](https://sketchbook-docs.vercel.app/plugins/agent/) |
| [`@usesketchbook/opencode-plugin`](https://www.npmjs.com/package/@usesketchbook/opencode-plugin) | OpenCode tools, skills, slash commands, subagents, and `sketchbook.*` permissions | [OpenCode plugin README](https://github.com/Davecelot/sketchbook/blob/main/plugins/opencode/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/opencode-plugin) | [OpenCode plugin guide](https://sketchbook-docs.vercel.app/plugins/opencode/) |
| [Sketchbook Docs](https://sketchbook-docs.vercel.app) | Setup guides, CLI reference, plugin walkthroughs, and component demos | — | — | [Docs home](https://sketchbook-docs.vercel.app/) |

Studio and both plugins call the Sketchbook CLI. They do not reimplement its commands.

## Quick start

Use Node `^22.18 || >=24`. The tested pin is Node.js 26.13.1 LTS with npm 12.2.3. See the [contributor setup](https://github.com/Davecelot/sketchbook/blob/main/CONTRIBUTING.md) for patched versions on older LTS lines.

```sh
mkdir my-design-system
cd my-design-system
npm exec --yes --package=@usesketchbook/cli -- sketchbook init --start library --dry-run
npm exec --yes --package=@usesketchbook/cli -- sketchbook init --start library
npx sketchbook check
```

`--dry-run` lists the files init would write. Run the same command without that flag to create the project. `init` adds the CLI as a dev dependency. A passing `check` exits `0`. Exit `1` is a failure. Exit `2` is a pass with flagged overrides.

To open the local dashboard after the project exists:

```sh
npm install -D @usesketchbook/studio
npx sketchbook studio
```

Studio prints `Sketchbook Studio http://127.0.0.1:4317` and binds that loopback address only.

For an existing app, add `--adopt` and run `init` from the app directory. To bring your own tokens, use `--start import --from <tokens file>`. The [Quickstart](https://sketchbook-docs.vercel.app/start/quickstart/) lists all seven starters: `blank`, `foundations`, `library` (default), `library+kits`, `pick`, `import`, and `from-codebase`.

Plain `init` creates a core-only project and writes its initial inventory to `docs/harness.md`. Add `--agent <profile>` to install shared project guidance. Profiles are `claude`, `codex`, `gemini`, `copilot`, `trae`, `jetbrains`, and `generic`. Run `npx sketchbook doctor` to inspect the setup, then confirm what your client loaded. See the [agent compatibility map](https://github.com/Davecelot/sketchbook/blob/main/docs/agent-compatibility.md).

Run `npx sketchbook` in a terminal to open the interactive menu. Commands that change files show a preview where supported. Type `y` and press Enter to confirm, or press Enter to cancel. Use `npx sketchbook help <command> --details` for the full option list.

## What composes Sketchbook

```mermaid
flowchart LR
  S["Edit a source<br/>brand · tokens · contract · decision"] --> G["Rebuild<br/>generators"]
  G --> K{"Checks"}
  K -- fail --> S
  K -- pass --> O["Outputs<br/>CSS · components · Storybook · Figma · docs"]
```

Edit the source that owns the change, then rebuild. A failing check points you back to the file that needs attention.

| Part | What it holds |
| --- | --- |
| **Contracts and spec** | One contract per component, `spec/registry.json`, and `spec/decisions/DECISIONS.md`. You edit these. |
| **Tokens and themes** | `brand.config.json` picks 19 foundation families from 63 cited presets, or your own values. Semantic tokens live in `spec/tokens/semantic/`. |
| **Reference library and harness** | 38 Web Components, 8 page templates, 33 checks in this repository, Storybook, and browser tests. M1 runs only with `--maintainer`. H2–H5 check Sketchbook’s own sources. |
| **Studio** | Optional local dashboard for Overview, Components, Evidence, Tokens, Logs, Terminal, and Decisions. |
| **Agent plugin** | Nine allowlisted MCP tools, 14 skills, 11 rules, 4 slash commands, and edit-guard hooks. |
| **OpenCode plugin** | Tools from the CLI capabilities manifest, 14 skills, 12 `/sketchbook-*` commands, 9 subagents, and permission actions. |
| **Docs** | [Public documentation](https://sketchbook-docs.vercel.app/) and the [repository documentation index](https://github.com/Davecelot/sketchbook/blob/main/docs/README.md). |

When the planning and test-first gates are enabled, a new component follows this path:

1. **Contract.** `contract.json` and `contract.md` describe the API, tokens, and accessibility. `sketchbook check` must pass.
2. **Plan.** `plan.md` states scope, files, tokens, accessibility approach, test plan, and open questions.
3. **Approval.** A person records approval with `npx sketchbook approve <name> --by <person>`. Check C4 verifies that the approval still covers the current scope.
4. **Tests first.** Write stories and a behavior spec from the contract. Run `npx sketchbook evidence red <name>` and confirm the tests fail for the intended reason.
5. **Implement** the smallest code that passes, using the component’s own tokens.
6. **Verify and review.** Record `npx sketchbook evidence green <name>`. Run checks and typecheck, review the component, then run `npx sketchbook evidence ready <name>` before it moves to `beta`.

| You edit | The harness generates | Rebuilt output |
| --- | --- | --- |
| `brand.config.json` | Foundation tokens | `spec/tokens/foundation/*` |
| `spec/tokens/semantic/*` | Light and dark theme variables | `generated/**` |
| `spec/components/<name>/contract.json` | Component styles, docs, stories | `src/components/*/*.styles.ts` |

The default library follows [shadcn/ui](https://ui.shadcn.com) as a starting point you can edit or replace. Rename the `sb` prefix with `npx sketchbook prefix <name>`.

<details>
<summary>Default components and templates</summary>

**Components (38):** Accordion, Alert, Aspect Ratio, Avatar, Badge, Breadcrumb, Button, Button Group, Card, Checkbox, Collapsible, Command, Dialog, Direction, Empty, Field, Input, Input Group, Item, Kbd, Label, Native Select, Pagination, Progress, Radio Group, Scroll Area, Separator, Sidebar, Skeleton, Slider, Spinner, Switch, Table, Tabs, Textarea, Toggle, Toggle Group, Typography.

**Templates (8):** Dashboard, Data Table, Docs Article, Form States, Onboarding, Profile, Settings, Sign In.

</details>

<details>
<summary>Use the default components in plain HTML</summary>

The `@usesketchbook/cli` package carries the CLI, checks, generators, and this reference library. An app should depend on the team’s own package: `sketchbook init` creates it with `lit` as its only runtime dependency.

Without a bundler:

```html
<link rel="stylesheet" href="node_modules/@usesketchbook/cli/generated/css/tokens.css" />
<script src="node_modules/@usesketchbook/cli/dist/sketchbook.js"></script>

<sb-input label="Email" type="email" name="email" required></sb-input>
<sb-button type="submit">Save</sb-button>
```

With a bundler, import `@usesketchbook/cli` or `@usesketchbook/cli/components/button`, and always import `@usesketchbook/cli/tokens.css`. `lit` and `@lit/context` are peer dependencies. `lucide-static` is an optional peer used by `sketchbook icons add`. Dark mode follows `prefers-color-scheme`, or set `data-theme="dark"` on `<html>`. See [Use the components](https://sketchbook-docs.vercel.app/guides/use-components/).

</details>

## Core CLI commands

These commands come from the CLI registry. Run `npx sketchbook help <command> --details` for options. The [CLI reference](https://github.com/Davecelot/sketchbook/blob/main/docs/cli.md) lists every flag.

| Command | What it does |
| --- | --- |
| `sketchbook init` | Set up a design system from a starter, or update setup in an existing project |
| `sketchbook harness` | Find and install agent skills, rules, and named workflows |
| `sketchbook workspace` | Review status and check findings in a read-only terminal workspace |
| `sketchbook studio` | Open Sketchbook Studio on `127.0.0.1` |
| `sketchbook status` | See the active brand, component counts, token overrides, and design sync status |
| `sketchbook doctor` | See what needs attention in the project |
| `sketchbook upgrade` | Update harness-owned files from the installed engine or a newer source |
| `sketchbook migrate` | Move a project onto the decision-backed lifecycle |
| `sketchbook generate` | Rebuild tokens, styles, and other generated outputs |
| `sketchbook prefix` | Change the element and CSS prefix, then rebuild and check |
| `sketchbook swap` | Change the token builder or design-file adapter, then rebuild and check |
| `sketchbook propagate` | Rebuild outputs after a source change and record the build |
| `sketchbook add` | Install a catalog component, or start a new contract with `--blank` |
| `sketchbook approve` | Record a person’s approval of a contract and plan |
| `sketchbook promote` | Move contract and registry statuses together |
| `sketchbook remove` | Remove a component after you review dependencies and local edits |
| `sketchbook list` | Browse installed and available components |
| `sketchbook kits` | Browse, install, or remove template kits |
| `sketchbook api` | Look up shared property, event, and state names |
| `sketchbook examples` | Write default preview examples into component contracts that do not already declare them |
| `sketchbook tokens` | Set foundation values, rename semantic tokens, or trace impact |
| `sketchbook presets` | Browse foundation presets by family |
| `sketchbook brand` | Add, list, or switch brands that share semantic token names |
| `sketchbook icons` | List project icons or add icons from Lucide |
| `sketchbook sync` | Prepare scripts to update or verify the Figma file |
| `sketchbook docs` | Read a component or kit’s variants, tokens, and accessibility guidance |
| `sketchbook audit-css` | Inspect a stylesheet and draft foundation choices |
| `sketchbook audit-page` | Check a page for a level-one heading and a main landmark |
| `sketchbook audit-decisions` | Compare settled decisions with an earlier copy or Git revision |
| `sketchbook measure` | Render a page in Chromium and report type, color, contrast, and spacing |
| `sketchbook evidence` | Record red, green, stub, or ready evidence for a component |
| `sketchbook check` | Check that sources and outputs agree |
| `sketchbook selftest` | Run the harness test suite |
| `sketchbook explain` | Trace a token, component, or decision to its source |
| `sketchbook help` | Find a command or look up usage, options, and examples |
| `sketchbook --version` | Print the installed Sketchbook CLI version (`-v` and `sketchbook version` do the same) |
| `sketchbook capabilities` | List the engine version, automation protocol, and command manifest |

Global options include `--json`, `--dry-run` on commands that support it, `--help`, `--details`, and `--version`.

## Evidence

In the November 2026 benchmark, 9 of 10 runs with project files alone produced a valid Switch contract, compared with 0 of 10 from an empty folder. The study used a small sample and Sketchbook’s own scoring scripts. [Benchmark results](https://github.com/Davecelot/sketchbook/blob/main/docs/research/value-benchmark/SUMMARY.md)

The November 11, 2026 installation retest covered a new project, an adopted app, and a checkout. It recorded 168 passing harness tests and 100 passing component behavior tests in an initialized project. One Claude setup step was simulated. [Installation retest](https://github.com/Davecelot/sketchbook/blob/main/docs/research/cli-distribution-retest-2/README.md)

Browse [Evidence](https://sketchbook-docs.vercel.app/reference/evidence/) for methods and limits. Use [Status](https://sketchbook-docs.vercel.app/reference/status/) for current component and audit counts.

## Work on this repository

From the checkout root, run `npm ci`, then `npm run storybook` for the reference library or `npm run docs:build` for the public docs. The [contributor guide](https://github.com/Davecelot/sketchbook/blob/main/CONTRIBUTING.md) maps the engine, reference library, and docs app.

## Docs, releasing, and license

- [Public documentation](https://sketchbook-docs.vercel.app/)
- [CLI reference](https://github.com/Davecelot/sketchbook/blob/main/docs/cli.md)
- [Studio guide](https://sketchbook-docs.vercel.app/guides/studio/)
- [Plugins](https://sketchbook-docs.vercel.app/plugins/)
- [Release runbook](https://github.com/Davecelot/sketchbook/blob/main/docs/releasing.md)
- [Security policy](https://github.com/Davecelot/sketchbook/blob/main/SECURITY.md)
- [Support](https://github.com/Davecelot/sketchbook/blob/main/SUPPORT.md)
- [Code of Conduct](https://github.com/Davecelot/sketchbook/blob/main/CODE_OF_CONDUCT.md)
- [Governance](https://github.com/Davecelot/sketchbook/blob/main/GOVERNANCE.md)
- [Contributing](https://github.com/Davecelot/sketchbook/blob/main/CONTRIBUTING.md)
- [Decisions](https://github.com/Davecelot/sketchbook/blob/main/spec/decisions/DECISIONS.md)
- [MIT license](https://github.com/Davecelot/sketchbook/blob/main/LICENSE)

Sketchbook is maintained by a single maintainer. Issues are open for bug reports, questions, and feedback. Report vulnerabilities privately through the security policy.

Component list, names, and visual reference from shadcn/ui (MIT); icons from Lucide (ISC); CLI conventions adapted from CLI-Anything (Apache-2.0). See [THIRD_PARTY_NOTICES.md](https://github.com/Davecelot/sketchbook/blob/main/THIRD_PARTY_NOTICES.md).
