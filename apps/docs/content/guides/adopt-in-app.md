---
title: "Use in an existing app"
description: "Set up Sketchbook in an app you already maintain."
order: 40
---

Create the design system in its own folder inside your app. The default is `design-system/`. Sketchbook adds a script to the app’s `package.json` so you can run the design-system checks from the app root.

Run the following commands from your app directory. npm fetches `@usesketchbook/cli`, and `init` adds it as a dev dependency of the design-system project.

1. **Preview.** Use `--dir` to name another folder.

   ```terminal
   npm exec --yes --package=@usesketchbook/cli -- sketchbook init --adopt --start library --dry-run
   ```

2. **Run it.** Replace `library` in both commands if you want a different [starter](/start/quickstart/#starting-points).

   ```terminal
   npm exec --yes --package=@usesketchbook/cli -- sketchbook init --adopt --start library
   ```

   The command creates a core-only project. Append `--agent trae` to select TRAE or use a comma-separated list to set up several clients. See [available profiles and their files](/concepts/agent-compatibility/#install-a-profile). `--no-install` skips dependency and Chromium setup.

3. **Open the design-system folder.** Run the CLI there. If you use an agent, open the same folder as its workspace so it can find the [shared skills and client instructions](/concepts/agent-compatibility/). If you selected Claude Code, follow its [activation steps](/concepts/claude-layer/).

## Repair

From the design-system folder, run `init` again to restore files for the selected profiles. Use `--agent` to add a profile or `--with forge` to set up Claude and the optional skill for writing your own skills.

```terminal
npx sketchbook init
npx sketchbook init --agent codex --dry-run
npx sketchbook init --with forge
```

## Check health

`doctor` is read-only. It reports the starter, harness version, components, kits, overrides, design sync, brands, the commit gate, failing checks and the selected agent integrations.

```terminal
npx sketchbook doctor
```

## Upgrade

From the design-system folder, install the intended CLI release and preview the changes to harness-owned files.

```terminal
npm install --save-dev @usesketchbook/cli@latest
npx sketchbook upgrade --dry-run
```

Review the preview, then apply the changes.

```terminal
npx sketchbook upgrade --yes
```

Replace `latest` with a version number to select a specific release. The install command also replaces an existing `file:` dependency on a local tarball. `upgrade` reads from the installed CLI and reports which team-owned files it leaves in your project. For upgrades directly from a Sketchbook checkout or Git URL, see [`upgrade` in the CLI reference](/cli/project/#upgrade).

## Next steps

- [Project setup](/cli/project/): every option of `init`, `status`, `doctor` and `upgrade`.
- [Claude layer](/concepts/claude-layer/): the staged skills, commands, rules and hooks.

Source of truth: `CLAUDE.md`, `harness/templates/move-to-claude-INSTALL.md`, `.claude/skills/onboarding/SKILL.md`, `docs/cli.md`
