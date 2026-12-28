<div align="center">

<img src="brand/sketchbook-icon.svg" alt="Sketchbook" width="96" height="96" />

# Sketchbook

**Start with a working design system. Make it yours.**<br />
Choose a starter, change the sources your team owns, and use the Sketchbook CLI to rebuild and check your work.

<br />

[![CLI](https://img.shields.io/npm/v/@usesketchbook/cli?style=flat-square&labelColor=555&label=CLI&color=e07a3f)](https://www.npmjs.com/package/@usesketchbook/cli?activeTab=readme)
[![OpenCode Plugin](https://img.shields.io/npm/v/@usesketchbook/opencode-plugin?style=flat-square&labelColor=555&label=OpenCode%20Plugin&color=3d85c6)](https://www.npmjs.com/package/@usesketchbook/opencode-plugin?activeTab=readme)
[![Agent Plugin](https://img.shields.io/npm/v/@usesketchbook/agent-plugin?style=flat-square&labelColor=555&label=Agent%20Plugin&color=6aa84f)](https://www.npmjs.com/package/@usesketchbook/agent-plugin?activeTab=readme)
[![License](https://img.shields.io/badge/License-MIT-6aa84f?style=flat-square&labelColor=555)](./LICENSE)
[![Docs](https://img.shields.io/badge/Docs-https%3A%2F%2Fsketchbook--docs.vercel.app%2F-8e7cc3?style=flat-square&labelColor=555)](https://sketchbook-docs.vercel.app/)

[Security policy](./SECURITY.md) · [Code of Conduct](./CODE_OF_CONDUCT.md) · [Support](./SUPPORT.md) · [Governance](./GOVERNANCE.md)

[Quick start](#quick-start) · [Contributing](./CONTRIBUTING.md) · [How it works](#how-it-works) · [Evidence](#evidence) · [Use cases](#what-you-can-do-with-it) · [Public docs](https://sketchbook-docs.vercel.app/)

</div>

<br />

## What is Sketchbook

Sketchbook gives your team a workflow for building and maintaining a design system. It ships a CLI, a reference Web Components library, and starters you can adapt to your brand. Sketchbook is the product; the Sketchbook CLI is the command-line tool; the harness is the CLI's generators, checks and guidance that turn your sources into outputs and instructions coding agents can follow.

| Part | What it is |
| --- | --- |
| **Sources of truth** | Brand config, semantic tokens, one contract per component, a decision log. You edit these. |
| **Generators** | Rebuild foundation tokens, CSS, component styles, Storybook and the Figma file from the sources. |
| **Checks** | 33 checks in this repository (M1 runs only with `--maintainer`; H2–H5 check Sketchbook's own sources and find nothing in an installed project): tokens, contrast, contracts, drift, white-label, decisions and more. |
| **Gates** | When the gates are enabled, a new component stops at a planning gate and is built test-first; checks verify the approval (C4) and recorded evidence (C5), and a person or agent reviews it before beta. |
| **Agent guidance** | Portable project instructions and task workflows for any client, plus the Claude Code layer (14 skills, 11 rules, 12 commands and hooks), an [OpenCode plugin](#use-sketchbook-in-opencode) that registers tools, skills, slash commands and subagents, and an [agent plugin](#use-sketchbook-in-cursor-and-other-agent-plugins-clients) that ships MCP tools, skills, rules, commands and edit-guard hooks. |
| **Outputs** | Tokens, a Web Components library (the default output), 8 page templates, Storybook, a Figma file and docs. The default library follows [shadcn/ui](https://ui.shadcn.com) and is a starting point you can edit or replace. |

Bring your tokens or an existing app, or start with the library and change it as you go.

## Quick start

Use a supported Node (`^22.18 || >=24`); the tested pin is Node.js 26.13.1 LTS with npm 12.2.3. See the [contributor setup instructions](./CONTRIBUTING.md) for patched versions on older LTS lines. Create a design system with [`@usesketchbook/cli` on npm](https://www.npmjs.com/package/@usesketchbook/cli).

```sh
mkdir my-design-system
cd my-design-system
npm exec --yes --package=@usesketchbook/cli -- sketchbook init --start library --dry-run
npm exec --yes --package=@usesketchbook/cli -- sketchbook init --start library
npx sketchbook check
```

Run `npx sketchbook` in a terminal to explore the interactive menu. Choose a number and press Enter; previews appear before changes, and Enter cancels at the confirmation prompt. Use `npx sketchbook help <command> --details` for the full command reference.

To open the local dashboard, install the optional Studio package and run `npx sketchbook studio`. Studio binds `127.0.0.1` only. See the [Studio guide](https://sketchbook-docs.vercel.app/guides/studio/).

```sh
npm install -D @usesketchbook/studio
npx sketchbook studio
```

`init` adds the CLI as a dev dependency of the design-system project. For an existing app, add `--adopt` to `init` and run it from the app directory. To bring your own tokens, use `--start import --from <tokens file>`. See the [Quickstart](https://sketchbook-docs.vercel.app/start/quickstart/) for all seven starters and the [upgrade guide](https://sketchbook-docs.vercel.app/guides/adopt-in-app/#upgrade) for updating the CLI and harness.

Plain `init` creates a core-only project and writes its initial inventory to `docs/harness.md`. Add `--agent <profile>` to install shared project guidance — the `contract-author`, `component-builder`, `hammock` and `review-rangers` skills and the shared rules — plus your client's files. For example, `--agent claude` stages the Claude layer under `move-to-.claude/` for you to activate, and `--agent codex,trae` selects both integrations. The same flag adds profiles to an existing project. Run `npx sketchbook doctor` to inspect your setup, then confirm what your client loaded. [Agent compatibility guide](./docs/agent-compatibility.md)

## Use Sketchbook in OpenCode

The `@usesketchbook/opencode-plugin` package brings Sketchbook into OpenCode directly: it registers your Sketchbook CLI's commands as OpenCode tools (commands that support `--dry-run` preview before they write), the shared agent catalog as skills, slash commands and subagents, plus `sketchbook.*` permission actions you can allow or prompt on separately from file edits. It needs Sketchbook CLI 0.14.0 or later. Verified on December 13, 2026 on OpenCode 2.4.5 with plugin 0.4.0 and CLI 0.14.0: it loaded 14 skills, 12 commands and 9 subagents with fail-closed permissions ([plugin README](./plugins/opencode/README.md); [RC verification](./docs/research/rc-verification-2026-12-13.md)).

Add the plugin to your OpenCode configuration and restart OpenCode:

```json
{ "plugin": ["@usesketchbook/opencode-plugin"] }
```

Then call the `sketchbook capabilities` tool in a session to see which Sketchbook CLI and version the plugin resolved. Full walkthrough: [the OpenCode plugin guide](https://sketchbook-docs.vercel.app/plugins/opencode/). For the lighter-weight path — project guidance for your client (`AGENTS.md` for most profiles, `CLAUDE.md` for `claude`) and shared skills without the plugin — see the [agent profiles](#quick-start) in the quick start.

## Use Sketchbook in Cursor and other Agent Plugins clients

The `@usesketchbook/agent-plugin` package brings Sketchbook into Cursor, Grok Build, and other Agent Plugins-compatible MCP hosts: nine allowlisted MCP tools (seven read-only, two preview-and-confirm writes), 14 skills, 11 rules, 4 slash commands, and edit-guard hooks. It needs Sketchbook CLI `^0.15.0` and Node `^22.18 || >=24`. Verified on December 23, 2026 on Linux with plugin 0.1.0: 19 of 19 plugin tests, NDJSON MCP smoke checks, and hook exit `2` on a protected generated path ([plugin README](./plugins/agent/README.md)). Interactive Cursor and Grok Build GUI loading, macOS, and Windows remain unverified.

Install the npm package, or add this repository as a plugin marketplace:

```sh
npm i @usesketchbook/agent-plugin
```

Configure the client to launch the stdio server:

```json
{
  "mcpServers": {
    "sketchbook": {
      "command": "npx",
      "args": ["sketchbook-mcp"]
    }
  }
}
```

Then call the `sketchbook_status` tool to confirm the MCP server loaded. Full walkthrough: [the agent plugin guide](https://sketchbook-docs.vercel.app/plugins/agent/).

## Work on this repository

From the checkout root, run `npm ci` and then `npm run storybook` for the reference library or `npm run docs:build` for the public docs. The [contributor guide](./CONTRIBUTING.md) maps the engine, reference library, and docs app and lists the verification commands.

## How it works

Edit the source that owns the change, then rebuild. If a check finds drift, its result points you back to what needs attention.

```mermaid
flowchart LR
  S["Edit a source<br/>brand · tokens · contract · decision"] --> G["Rebuild<br/>generators"]
  G --> K{"33 checks<br/>+ guard hooks"}
  K -- fail --> S
  K -- pass --> O["Outputs<br/>CSS · components · Storybook · Figma · docs"]
```

Use this workflow to design a new component when the planning and test-first gates are enabled.

1. **Contract.** `contract.json` and `contract.md` describe the API, tokens and accessibility. `npm run check` must pass.
2. **Plan.** `plan.md` states scope, files, tokens, accessibility approach, test plan and open questions.
3. **Approval.** A person reviews the contract and plan and records approval with `npm run sketchbook -- approve <name> --by <person>`. Check C4 verifies that the approval still covers the current scope.
4. **Tests first.** Write stories and a behavior spec from the contract. Run `npm run sketchbook -- evidence red <name>` and confirm the tests fail for the intended reason.
5. **Implement** the smallest code that passes, using only the component's own tokens.
6. **Verify and review.** Record `npm run sketchbook -- evidence green <name>` with the same spec and test setup. Run checks and typecheck, review the component, then run `npm run sketchbook -- evidence ready <name>` before it moves to `beta`.

**Checks and hooks have different scopes.** The configured Git commit gate runs deterministic checks. Claude Code hooks can block edits to generated files and accepted decisions; Gemini CLI and Copilot have adapters for specific native edit tools. Hook activation, trust and tool coverage vary by client. The Claude layer also loads task-specific rules by `paths:` (SB-0114). See the [compatibility map](./docs/agent-compatibility.md) for current coverage and limitations.

| You edit | The harness generates | Never edit |
| --- | --- | --- |
| `brand.config.json` | Foundation tokens (color, type, spacing, radius, elevation, motion, density, grid, icons, layers) | `spec/tokens/foundation/*` |
| `spec/tokens/semantic/*` | Light and dark theme variables | `generated/**` |
| `spec/components/<name>/contract.json` | Component styles, docs, stories, Figma components | `src/components/*/*.styles.ts` |

<details>
<summary><b>With Claude Code</b>: slash commands</summary>

| Command | What it does |
| --- | --- |
| `/init` | Sets up or rebrands the design system |
| `/start` | Picks a starting point with you |
| `/foundations` | Edits foundations: guided, preset, expert, import, scratch or roast |
| `/roast-foundations` | Roasts the current foundations against standards and accessibility, with evidence (read-only) |
| `/import-tokens` | Brings in existing tokens as a reviewed proposal |
| `/kits` | Adds page templates |
| `/add <Component>` | Installs a component or designs a new one, contract first, up to the planning gate |
| `/check` | Runs the checks and explains any failure |
| `/explain <thing>` | Traces any value back to its source |
| `/sync` | Updates the Figma file |
| `/swap` | Swaps the token builder or design tool without touching the spec |
| `/tour` | Explains what each command is for |

For CLI options, run `npx sketchbook help <command> --details`. The slash-command files live in [`.claude/commands/`](./.claude/commands/).

</details>

<details>
<summary><b>Use the default components</b> in plain HTML</summary>

The `@usesketchbook/cli` package carries the CLI, checks, generators and the tools they run, plus this reference library, so it installs those tools too. An app should depend on the team's own package instead: `sketchbook init` creates it with `lit` as its only runtime dependency.

Without a bundler, load the self-contained bundle (Lit included):

```html
<link rel="stylesheet" href="node_modules/@usesketchbook/cli/generated/css/tokens.css" />
<script src="node_modules/@usesketchbook/cli/dist/sketchbook.js"></script>

<sb-input label="Email" type="email" name="email" required></sb-input>
<sb-button type="submit">Save</sb-button>
```

With a bundler, import every element with `@usesketchbook/cli`, or only the families a page uses with `@usesketchbook/cli/components/button` (and its siblings). Always import `@usesketchbook/cli/tokens.css`. `lit` and `@lit/context` are peer dependencies, so the app shares one copy. `lucide-static` is an optional peer used only by `sketchbook icons add`.

Dark mode follows `prefers-color-scheme`, or set `data-theme="dark"` on `<html>`. Rename the `sb` prefix with `npx sketchbook prefix <name>`.

</details>

## Benefits

| | |
| --- | --- |
| **Agree on the component before building** | Contract, plan, approval, tests, checks and review, documented for contributors and agents. |
| **Agent guidance** | Shared instructions describe the process; client-specific hooks and deterministic checks provide additional safeguards. |
| **Run checks locally** | 33 checks in this repository run locally at no model cost and can each fail; M1 runs only for maintainers. |
| **Rebuild from shared sources** | Code, Storybook, CSS variables and Figma stay in step because they come from the same files. |
| **Every foundation is yours** | 19 foundation families with 63 cited presets, or your own values, in one config. |
| **Start where you are** | Seven starters, from blank to an existing codebase. |
| **Review accessibility as you build** | Contracts target WCAG 2.2 AA. Browser tests and accessibility audits cover different parts of that work. |
| **Review before you upgrade** | Preview how `sketchbook upgrade` will update harness-owned files. |

## Evidence

In the November 2026 benchmark, 9 of 10 runs with project files alone produced a valid Switch contract, compared with 0 of 10 from an empty folder. The study used a small sample and Sketchbook’s own scoring scripts. [Benchmark results](./docs/research/value-benchmark/SUMMARY.md)

The November 11, 2026 installation retest covered a new project, an adopted app, and a checkout. It recorded 168 passing harness tests and 100 passing component behavior tests in an initialized project. One Claude setup step was simulated. [Installation retest](./docs/research/cli-distribution-retest-2/README.md)

Browse [Evidence](https://sketchbook-docs.vercel.app/reference/evidence/) for methods and limits. Use [Status](https://sketchbook-docs.vercel.app/reference/status/) for the current component and audit counts.

## What you can do with it

- Run design-system work as a repeatable process: contract, plan, approval, tests, checks, review.
- Give coding agents your sources, workflow gates and the safeguards supported by their client.
- Define color, type, spacing and radius from presets or your own values, and see the impact before you apply it.
- Import tokens from Figma, Tokens Studio, DTCG or CSS variables, and review them as a proposal first.
- Add the harness to an existing app, in its own folder, with one script in your `package.json`.
- Propose tokens from an existing codebase's CSS (`sketchbook audit-css`).
- Design a new component with an agent, contract first, with tests written before the code.
- Roast your foundations against standards and accessibility, with evidence.
- Keep Figma in step with code. Explore the downloadable example and configure your own sync target. [Figma setup](https://sketchbook-docs.vercel.app/concepts/design-file/).
- Start from the shadcn/ui look and edit it until it is yours, or replace the library and keep the harness.
- Build pages from templates: sign-in, settings, dashboard, data table, onboarding, profile, docs article, form states.
- Rename the element prefix, or swap the token builder or design tool, without touching the spec.

<details>
<summary><b>Default components and templates</b></summary>

**Components (38):** Accordion, Alert, Aspect Ratio, Avatar, Badge, Breadcrumb, Button, Button Group, Card, Checkbox, Collapsible, Command, Dialog, Direction, Empty, Field, Input, Input Group, Item, Kbd, Label, Native Select, Pagination, Progress, Radio Group, Scroll Area, Separator, Sidebar, Skeleton, Slider, Spinner, Switch, Table, Tabs, Textarea, Toggle, Toggle Group, Typography.

**Templates (8):** Dashboard, Data Table, Docs Article, Form States, Onboarding, Profile, Settings, Sign In.

</details>

## Docs

- [Public documentation](https://sketchbook-docs.vercel.app/) for setup guides, the CLI reference, and interactive component demos.
- [Repository documentation index](./docs/README.md) for guides, audits, and research.
- [Security policy](./SECURITY.md) for private vulnerability reporting and supported code.
- [Support](./SUPPORT.md) for bug reports, questions and feedback.
- [Code of Conduct](./CODE_OF_CONDUCT.md) for community standards and reporting.
- [Governance](./GOVERNANCE.md) for project identity, decision principles, component lifecycle, and release governance.
- [Getting started](./docs/getting-started.md) for your first changes in an initialized project.
- [CLI reference](./docs/cli.md): every command and option.
- [Sketchbook Studio](https://sketchbook-docs.vercel.app/guides/studio/): the local dashboard for a workspace.
- [Agent compatibility](./docs/agent-compatibility.md): supported instruction entry points, hook coverage and model-family test targets.
- [Plugins guide](https://sketchbook-docs.vercel.app/plugins/): using Sketchbook inside OpenCode, Cursor, Grok Build, and other Agent Plugins clients.
- [OpenCode plugin](https://sketchbook-docs.vercel.app/plugins/opencode/): using Sketchbook inside OpenCode with the plugin.
- [Agent plugin](https://sketchbook-docs.vercel.app/plugins/agent/): using Sketchbook from Cursor, Grok Build, and other Agent Plugins clients.
- [Decisions](./spec/decisions/DECISIONS.md): why the system is the way it is.
- [Research](./docs/research/): standards and starting-point research behind the presets.

## Maintenance

Sketchbook is maintained by a single maintainer. Issues are open for bug reports, questions and feedback. See [Support](./SUPPORT.md). Vulnerabilities are private. See [Security policy](./SECURITY.md). Read [Contributing](./CONTRIBUTING.md) before proposing a change.

## Credits

Component list, names and visual reference from shadcn/ui (MIT); icons from Lucide (ISC); CLI conventions adapted from CLI-Anything (Apache-2.0); process patterns generalized from a production design system. See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
