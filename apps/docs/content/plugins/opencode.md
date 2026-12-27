---
title: "OpenCode plugin"
description: "Install @usesketchbook/opencode-plugin to give OpenCode Sketchbook tools, skills, and commands."
order: 10
---

The OpenCode plugin is a thin, permission-aware adapter over the Sketchbook CLI. It discovers the engine installed in your project, reads its `capabilities` manifest, and registers the matching OpenCode tools, skills, slash commands, and subagents. Every result tells you which engine ran, and mutating operations preview before they write.

## Install

Prerequisites:

- **OpenCode V2** (plugins are npm-based in V2). The plugin is verified against OpenCode 2.4.5 and OpenCode Desktop 2.4.3; older hosts are not yet verified, and the 2.3.2 CLI did not load these tools. See [Evidence and limits](#evidence-and-limits).
- **A Sketchbook CLI with `capabilities`.** The published plugin is 0.5.0 and depends on `@usesketchbook/cli` `^0.15.0`. The next plugin release, 0.6.0, follows CLI 0.16.0. If you want your project to pin its own engine, add the CLI to the project (see [Choose the engine](#choose-the-engine)).

Install the plugin the way you install any OpenCode V2 npm plugin — add `@usesketchbook/opencode-plugin` to your OpenCode plugins and restart OpenCode:

```terminal
npm install --save-dev @usesketchbook/opencode-plugin
```

```json
{
  "plugins": ["@usesketchbook/opencode-plugin"]
}
```

The plugin requires no configuration and never writes your project or global OpenCode config; permissions are managed through OpenCode's own permission settings.

The OpenCode SDK (`@opencode/plugin`) is an optional peer, not a bundled dependency: the host supplies it to the plugin it loads. Load the plugin from OpenCode; installing the npm package somewhere else does not give it the SDK imports it needs.

**Verify the install.** Start a session in your project and call the `sketchbook capabilities` tool. It returns the manifest of the engine the plugin resolved for your location — engine name, version, and the full command list. If OpenCode shows compatibility errors instead, the engine's manifest is missing, malformed, or from an incompatible version, and the plugin registers nothing rather than a partial tool set (`SKETCHBOOK_INCOMPATIBLE_MANIFEST`).

## Choose the engine

The plugin resolves which Sketchbook CLI to run in this order:

1. **Project engine.** If the location has a `package.json`, the plugin resolves `@usesketchbook/cli` from it the way Node resolves any dependency. Your project's pinned version is what runs.
2. **Bundled engine.** Without a project, the plugin falls back to the CLI it ships as a dependency. This is what makes `sketchbook init` work in an empty directory.

To pin the engine in an existing project:

```terminal
npm install --save-dev @usesketchbook/cli
```

Every tool result and RPC response reports which engine ran (`source: "project" | "bundled"`, with its path and version), so you can always tell where an operation came from. Running a project-local engine asserts the `sketchbook.engine` permission — see [Permissions](#permissions).

The plugin doesn't hard-code the CLI's command list. It runs `sketchbook capabilities --json` and validates the manifest's protocol and envelope versions. New CLI commands appear without a plugin release as long as the protocol is unchanged; protocol or metadata changes need a new plugin version, and the old one refuses to guess.

## Use the tools

The plugin registers a `sketchbook` tool namespace with one tool per capabilities command, plus two control tools:

- `sketchbook capabilities` — return the active engine's full manifest.
- `sketchbook apply_preview` — apply a stored preview after revalidating it.

OpenCode lists most plugin tools only through its tool search. So that a request like "make our corners rounder" reaches Sketchbook without naming it, the namespace tells the agent to use these tools for design-system changes, and `sketchbook tokens` and `sketchbook apply_preview` are always listed.

Mutation tools preview by default and return the preview ID and fingerprint to pass to `sketchbook apply_preview`, instead of writing files. Interactive-only commands don't get tools; they use the native TUI and Desktop surfaces instead.

## Preview before applying

Mutating operations that support `--dry-run` follow a two-step flow:

1. **Preview.** The tool runs the operation as a dry run, stores the plan keyed by an operation ID, and records a SHA-256 fingerprint of the plan plus the exact operation — root, engine version, command, and arguments.
2. **Apply.** `sketchbook apply_preview` re-runs the same operation as a dry run. Only if the fresh fingerprint matches the stored one does it apply for real.

Apply is rejected as stale (`SKETCHBOOK_STALE_PREVIEW`) when the preview is unknown, already applied, made in a different location, made with a different engine version, or when the project changed since the preview was made. Marked-stale previews are never applied; make a new preview instead. One mutation runs at a time per project location, and a preview created in one project cannot be applied in another.

## Permissions

The plugin composes OpenCode's built-in permission checks with custom `sketchbook.*` actions, so you can allow or prompt on Sketchbook separately from general file edits. Sketchbook tools are never a way around OpenCode's own boundaries.

| Action | When it is asserted |
| --- | --- |
| `sketchbook.run` | Every Sketchbook tool call |
| `sketchbook.mutate` | Real writes whose risk is above `read`; dry runs do not ask |
| `sketchbook.delete` | `delete`-risk operations |
| `sketchbook.external` | Operations that write outside the project |
| `sketchbook.install` | Operations that install packages |
| `sketchbook.upgrade` | Operations that upgrade Sketchbook itself |
| `sketchbook.privileged` | Privileged operations |
| `sketchbook.init` | `init`, which may create a directory |
| `sketchbook.engine` | Running a project-local engine |
| `edit` | Real file writes, composed on top of the Sketchbook action |
| `external_directory` | Targets outside the active location, composed on top |

Risk comes from the selected subcommand first, then the command, then a conservative mutation-based default for older manifests. A dry run still asserts `sketchbook.run`, engine trust and path-boundary checks, but not the write actions; the real write asks once. Rejection is fail-closed: when a permission ask is rejected, the tool errors before the engine runs at all.

## Skills, commands, and subagents

The plugin embeds the shared Sketchbook [agent catalog](/harness/) as OpenCode surfaces: 14 skills, 12 `/sketchbook-*` slash commands, and 9 native subagents (one per skill agent brief). All of it is generated from the same catalog source the Harness renders other client projections from — nothing is copied by hand. Project-owned skills and subagents take precedence: the plugin skips any skill or subagent name your location already provides. Its commands all start with `sketchbook-`, so they never replace OpenCode's built-in commands such as `/init`.

## TUI commands

In the OpenCode palette, the plugin registers:

- `sketchbook.status` — what the plugin resolved and what it's doing now.
- `sketchbook.operations` — running and recent operations.
- `sketchbook.apply` — pick a command the palette can dry-run without extra input, review its plan, and confirm to apply it.

Open a session first: OpenCode shows the plugin's permission prompts inside a session, so from the home screen the palette asks you to open one and runs nothing.

The full palette apply flow has been verified on OpenCode 2.4.3; deeper TUI behavior remains host-API dependent. See [Evidence and limits](#evidence-and-limits).

## RPC and Desktop

For programmatic clients, the plugin exposes a typed RPC interface (`SketchbookRpc`) with the methods `capabilities`, `run`, `preview`, `apply`, `cancel`, and `status`, and the events `progress` and `operation`. Errors are typed and coded — including `SKETCHBOOK_STALE_PREVIEW`, `SKETCHBOOK_PERMISSION_DENIED`, `SKETCHBOOK_INCOMPATIBLE_MANIFEST`, `SKETCHBOOK_CLI_ERROR`, `SKETCHBOOK_NODE_NOT_FOUND`, `SKETCHBOOK_TIMEOUT`, `SKETCHBOOK_CANCELLED`, and `SKETCHBOOK_OUTPUT_LIMIT` — so clients never parse message text. Import it from `@usesketchbook/opencode-plugin/rpc`.

An experimental Desktop UI lives in `@usesketchbook/opencode-plugin/gui-experimental`. It is unverified; expect it to change or break.

## Evidence and limits

Verified December 13, 2026, with packed plugin 0.4.0 against packed `@usesketchbook/cli` 0.14.0, on macOS. Earlier runs are listed with their dates. The December 13 run is recorded in [the RC verification](https://github.com/Davecelot/sketchbook/blob/main/docs/research/rc-verification-2026-12-13.md), and [the plugin release checklist](https://github.com/Davecelot/sketchbook/blob/main/docs/opencode-plugin-release.md) explains how to repeat it. The full result files live in the maintainer's `sketchbook-test` sandbox. On December 14, 2026, the 47 scenarios passed again against artifacts packed from the release commit, and 47 of 47 passed against packed plugin 0.4.1 and CLI 0.14.1 ([patch verification](https://github.com/Davecelot/sketchbook/blob/main/docs/research/patch-verification-2026-12-14.md)). On December 15, 2026, 47 of 47 passed against packed plugin 0.5.0 and CLI 0.15.0 ([release verification](https://github.com/Davecelot/sketchbook/blob/main/docs/research/release-verification-2026-12-15.md)).

- **173 of 173 plugin unit tests passed** (December 13, 2026), and 47 of 47 sandbox scenarios passed against the packed CLI 0.14.0 and plugin 0.4.0. For 20 commands, the preview listed exactly the files the apply wrote. Writes started together ran one after the other in the order they were called, and stale previews were refused. [RC verification](https://github.com/Davecelot/sketchbook/blob/main/docs/research/rc-verification-2026-12-13.md)
- On a real OpenCode 2.4.5 host running on its shared background service (December 13, 2026), in a folder that held only `opencode.json`, an agent previewed and applied `init` with the blank starter through the plugin's tools, and the palette's status showed CLI 0.14.0. The `/sketchbook-*` commands appeared beside OpenCode's own `/init`.
- On December 5, 2026, 167 of 167 plugin unit tests passed, and 7 of 7 sandbox scenarios passed against the packed CLI 0.12.0 and plugin 0.2.0 artifacts — engine discovery, dry-run previews with no writes, stale-preview rejection, preview reuse and cross-project rejection, and permission-risk mapping.
- A real OpenCode 2.4.4 host (December 5, 2026) loaded the plugin with no compatibility errors and no engine execution at setup; Code Mode's `tools.sketchbook.capabilities({})` returned a valid manifest resolving CLI 0.12.0.
- A real OpenCode Desktop 2.4.3 host (December 2, 2026) found the tools without naming Sketchbook, completed the tool preview/apply flow and a no-input palette apply in an open session, asked to open a session from the home screen, and used the plugin end to end for a plain design request.
- Permission behavior was confirmed fail-closed on the real OpenCode 2.4.5 host (December 13, 2026): rejecting a mutating call aborted it with zero engine runs, and path arguments outside the project asserted `external_directory`. [RC verification](https://github.com/Davecelot/sketchbook/blob/main/docs/research/rc-verification-2026-12-13.md)

Not verified, and stated as such:

- **Windows and Linux.** Every verified run was on macOS.
- **The Desktop GUI.** Experimental and unverified.
- **The rest of the TUI.** The status and apply palette flows are verified; other TUI behavior depends on the host's APIs.
- **The minimum OpenCode version.** Verified on OpenCode 2.4.5 and a 2.4.3 Desktop binary; older 2.3.2 binaries did not load the current tools, and other versions are not verified.

## Troubleshooting and upgrading

| Symptom | What to do |
| --- | --- |
| `SKETCHBOOK_INCOMPATIBLE_MANIFEST` on load or first use | Upgrade `@usesketchbook/cli` in your project to 0.14.0 or later. CLI versions before 0.10.0 have no `capabilities` command and cannot drive the plugin. |
| Apply reports `SKETCHBOOK_STALE_PREVIEW` | The project, engine, or location changed since the preview was made. Run the operation again to make a fresh preview, then apply that. |
| A tool errors before anything ran | Check your OpenCode permission settings. A rejected `sketchbook.*` ask fails the tool without running the engine — allow the action or approve the ask and retry. |
| The engine resolved isn't the one you expected | Call `sketchbook capabilities` and read `source` in the result: `project` means your project's dependency, `bundled` means the plugin's. |
| `SKETCHBOOK_TIMEOUT`, `SKETCHBOOK_CANCELLED`, or `SKETCHBOOK_OUTPUT_LIMIT` | The engine ran but the operation exceeded a limit. Retry, cancel, or narrow the operation's scope. |

To upgrade the plugin, preview the CLI's own upgrade inside your project with `npx sketchbook upgrade --dry-run` first, and update the plugin dependency the way you update any npm dependency. The plugin picks up new CLI commands automatically as long as the capabilities protocol is unchanged.

Source of truth: `plugins/opencode/README.md`, `docs/opencode-plugin-release.md`, `plugins/opencode/src/server/`
