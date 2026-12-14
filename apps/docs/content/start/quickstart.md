---
title: "Quickstart"
description: "Set up your first design system and confirm the project passes its checks."
order: 10
---

Have Node.js 26.13.1 LTS and npm 12.2.3 ready (the tested pin; Sketchbook supports `^22.18 || >=24`). If you use an older LTS line, use Node.js 24.22.3 or 22.23.5, or a newer security patch on that line — see the [November 2026 security releases](https://nodejs.org/en/blog/vulnerability/november-2026-security-releases).

These steps use [the published CLI](https://www.npmjs.com/package/@usesketchbook/cli) and start you with a working component library. If you already have an app, follow [Use in an existing app](/guides/adopt-in-app/).

1. **Create an empty project folder.**

   ```terminal
   mkdir my-design-system
   cd my-design-system
   ```

2. **Preview the setup.** `--dry-run` shows what would change in the project.

   ```terminal
   npm exec --yes --package=@usesketchbook/cli -- sketchbook init --start library --dry-run
   ```

3. **Set up the project.** Init creates the source files, installs the project’s dependencies and Chromium, and runs the project checks.

   ```terminal
   npm exec --yes --package=@usesketchbook/cli -- sketchbook init --start library
   ```

4. **See what you installed.** Run `status` from the project folder for an overview. Open `docs/harness.md` for the initial installation inventory; it does not automatically reflect later changes. Run `npx sketchbook doctor` to inspect the current setup.

   ```terminal
   npx sketchbook status
   ```

5. **Check the project.** Look for exit code 0 on a fresh setup. If a check fails, read its suggested fix. [See what each exit code means](/concepts/checks/#run-the-checks).

   ```terminal
   npx sketchbook check
   ```

## Choose agent integrations

The commands above create a project that works without an agent. If you want your coding tool to load project guidance, [choose an agent profile](/concepts/agent-compatibility/#install-a-profile). Append `--agent <profile>` to both `init` commands to install the recommended skills and client setup, or add the profile later with `npx sketchbook init --agent <profile>`. For multiple clients, pass a comma-separated list such as `--agent codex,trae`. For the `claude` profile, also follow [Claude Code activation](/concepts/claude-layer/#install-it).

If you only need a skill or rule, [browse the Harness catalog](/harness/) instead. Run `npx sketchbook doctor` to see what’s on disk, then [confirm what your tool loaded](/concepts/agent-compatibility/#confirm-your-client-loaded-it).

## Commands you will use

| Command | What it does |
| --- | --- |
| `npm run check` | Run the standard checks (same as `sketchbook check`) |
| `npm run generate` | Rebuild tokens, styles and the other outputs |
| `npm run storybook` | Generate, then start Storybook |
| `npm run test:install` | Install the Chromium the browser tests use |
| `npm run test:component` | Run the component behavior tests |
| `npm run typecheck` | Type-check sources and stories |

## Starting points

In both `init` commands, pass the starter you need to `--start`.

| Starter | Choose it when |
| --- | --- |
| `blank` | You want to design every component from zero. |
| `foundations` | You want to settle tokens before any component. |
| `library` | You want a working library now and a rebrand later (default). |
| `library+kits` | You need screens fast: all components plus template kits. |
| `pick` | You need a subset: add `--components card,button`. |
| `import` | You already have tokens: add `--from <file>`. |
| `from-codebase` | You already have a product: add `--from "<css glob>"`. |

For example, replace `--start library` with `--start pick --components card,button` to start with two components.

You can keep Sketchbook’s token names and start using the project right away. If your team already has tokens, [review the import proposal](/guides/import-tokens/) before applying it. An import maps values; it doesn’t rename tokens. To compare naming options first, see [Choosing token names](/guides/choosing-token-names/).

> **Warning** Preview `npx sketchbook init --start <starter> --dry-run` before changing starters in an existing project. A successful change can remove components or kits. Commit or stash first so you can undo it with Git.

## Next steps

- [How it works](/concepts/how-it-works/)
- [Change your foundations](/guides/foundations/)
- [Add a component](/guides/add-component/)
- [Upgrade the CLI and Harness](/guides/adopt-in-app/#upgrade)

Source of truth: `harness/starters/*.json`, `docs/cli.md`, `harness/templates/move-to-claude-INSTALL.md`
