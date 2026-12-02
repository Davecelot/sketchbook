---
title: "OpenCode plugin"
description: "Install @usesketchbook/opencode-plugin to give OpenCode Sketchbook tools, skills, and commands."
order: 10
---

The OpenCode plugin is a thin, permission-aware adapter over the Sketchbook CLI. It discovers the engine installed in your project, reads its `capabilities` manifest, and registers the matching OpenCode tools, skills, slash commands, and subagents. Every result tells you which engine ran, and mutating operations preview before they write.

## Install

Prerequisites:

- **OpenCode V2** (plugins are npm-based in V2). On macOS, the plugin has been verified against OpenCode Desktop 2.4.3 and a 2.3.2 CLI binary; other versions and platforms are not yet verified — see [Evidence and limits](#evidence-and-limits).
- **A Sketchbook CLI with `capabilities`.** The plugin ships `@usesketchbook/cli` as a dependency and resolves it to 0.10.0 or later. If you want your project to pin its own engine, add the CLI to the project (see [Choose the engine](#choose-the-engine)).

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

Mutation tools preview by default and return a preview ID and fingerprint in their metadata instead of writing files. Interactive-only commands don't get tools; they use the native TUI and Desktop surfaces instead.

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
| `sketchbook.mutate` | Operations whose risk is above `read` |
| `sketchbook.delete` | `delete`-risk operations |
| `sketchbook.external` | Operations that write outside the project |
| `sketchbook.install` | Operations that install packages |
| `sketchbook.upgrade` | Operations that upgrade Sketchbook itself |
| `sketchbook.privileged` | Privileged operations |
| `sketchbook.init` | `init`, which may create a directory |
| `sketchbook.engine` | Running a project-local engine |
| `edit` | File mutations, composed on top of the Sketchbook action |
| `external_directory` | Targets outside the active location, composed on top |

Risk comes from the selected subcommand first, then the command, then a conservative mutation-based default for older manifests. Rejection is fail-closed: when a permission ask is rejected, the tool errors before the engine runs at all.

## Skills, commands, and subagents

The plugin embeds the shared Sketchbook [agent catalog](/harness/) as OpenCode surfaces: 11 skills, 12 `/sketchbook-*` slash commands, and 8 native subagents (one per skill agent brief). All of it is generated from the same catalog source the harness renders other client projections from — nothing is copied by hand. Project-owned skills and commands take precedence: the plugin skips any surface name your location already provides.

## TUI commands

In the OpenCode palette, the plugin registers:

- `sketchbook.status` — what the plugin resolved and what it's doing now.
- `sketchbook.operations` — running and recent operations.
- `sketchbook.apply` — apply a stored preview.

The live TUI depends on OpenCode's host APIs; the palette commands exist, but the full TUI experience has not been verified end to end. See [Evidence and limits](#evidence-and-limits).

## RPC and Desktop

For programmatic clients, the plugin exposes a typed RPC interface (`SketchbookRpc`) with the methods `capabilities`, `run`, `preview`, `apply`, `cancel`, and `status`, and the events `progress` and `operation`. Errors are typed and coded — including `SKETCHBOOK_STALE_PREVIEW`, `SKETCHBOOK_PERMISSION_DENIED`, `SKETCHBOOK_INCOMPATIBLE_MANIFEST`, `SKETCHBOOK_CLI_ERROR`, `SKETCHBOOK_NODE_NOT_FOUND`, `SKETCHBOOK_TIMEOUT`, `SKETCHBOOK_CANCELLED`, and `SKETCHBOOK_OUTPUT_LIMIT` — so clients never parse message text. Import it from `@usesketchbook/opencode-plugin/rpc`.

An experimental Desktop UI lives in `@usesketchbook/opencode-plugin/gui-experimental`. It is unverified; expect it to change or break.

## Evidence and limits

Verified November 30, 2026, with packed 0.1.x artifacts against `@usesketchbook/cli` 0.10.0. The runs are recorded with their dates and report paths in [the plugin release checklist](https://github.com/Davecelot/sketchbook/blob/main/docs/opencode-plugin-release.md); the reports themselves live in the maintainer's `sketchbook-test` sandbox (`reports/registry-e2e-report.md` and `reports/fixed-0.1.1-verification.md`).

- 148 of 148 plugin unit tests passed, and 7 of 7 sandbox scenarios passed on multiple runs — engine discovery, dry-run previews with no writes, stale-preview rejection, preview reuse and cross-project rejection, and permission-risk mapping.
- A real OpenCode Desktop 2.4.3 host loaded the plugin from the npm registry with no compatibility errors and no engine execution at setup, registered 8 subagents, 12 slash commands, and 11 skills, and ran the `sketchbook capabilities` and `sketchbook.status` tools against the resolved engine.
- Permission behavior was confirmed fail-closed on the real host: rejecting a mutating call aborted it with zero engine runs, and path arguments outside the project asserted `external_directory`.
- The registry run first caught a blocker — tools failed inside the host because `process.execPath` there is the OpenCode binary — which was fixed and re-verified in the follow-up 0.1.1 report.

Not verified, and stated as such:

- **Windows and Linux.** Every verified run was on macOS.
- **The Desktop GUI.** Experimental and unverified.
- **The live TUI.** Palette commands exist, but the TUI is host-API dependent.
- **A minimum OpenCode version.** The plugin was tested on a 2.3.2 CLI binary and a 2.4.3 Desktop binary only.

## Troubleshooting and upgrading

| Symptom | What to do |
| --- | --- |
| `SKETCHBOOK_INCOMPATIBLE_MANIFEST` on load or first use | Upgrade `@usesketchbook/cli` in your project to 0.10.0 or later. CLI versions before 0.10.0 have no `capabilities` command and cannot drive the plugin. |
| Apply reports `SKETCHBOOK_STALE_PREVIEW` | The project, engine, or location changed since the preview was made. Run the operation again to make a fresh preview, then apply that. |
| A tool errors before anything ran | Check your OpenCode permission settings. A rejected `sketchbook.*` ask fails the tool without running the engine — allow the action or approve the ask and retry. |
| The engine resolved isn't the one you expected | Call `sketchbook capabilities` and read `source` in the result: `project` means your project's dependency, `bundled` means the plugin's. |
| `SKETCHBOOK_TIMEOUT`, `SKETCHBOOK_CANCELLED`, or `SKETCHBOOK_OUTPUT_LIMIT` | The engine ran but the operation exceeded a limit. Retry, cancel, or narrow the operation's scope. |

To upgrade the plugin, preview the CLI's own upgrade inside your project with `npx sketchbook upgrade --dry-run` first, and update the plugin dependency the way you update any npm dependency. The plugin picks up new CLI commands automatically as long as the capabilities protocol is unchanged.

Source of truth: `plugins/opencode/README.md`, `docs/opencode-plugin-release.md`, `plugins/opencode/src/server/`
