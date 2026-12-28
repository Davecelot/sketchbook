<div align="center">

<img src="https://raw.githubusercontent.com/Davecelot/sketchbook/main/brand/sketchbook-icon.svg" alt="Sketchbook" width="96" height="96" />

# @usesketchbook/opencode-plugin

**Use your Sketchbook design system from inside OpenCode.** The plugin turns the Sketchbook CLI into OpenCode tools, skills, slash commands and subagents — previewing writes for commands that support `--dry-run` and asking permission before the real write.

<br />

[![npm version](https://img.shields.io/npm/v/@usesketchbook/opencode-plugin?style=flat-square&labelColor=555)](https://www.npmjs.com/package/@usesketchbook/opencode-plugin?activeTab=readme)
[![Sketchbook CLI](https://img.shields.io/badge/CLI-%E2%89%A5%200.14.0-3d85c6?style=flat-square&labelColor=555)](https://www.npmjs.com/package/@usesketchbook/cli?activeTab=readme)
[![verified on OpenCode 2.4.5](https://img.shields.io/badge/verified%20on%20OpenCode-2.4.5-6aa84f?style=flat-square&labelColor=555)](#status-and-evidence)
![license](https://img.shields.io/badge/license-MIT-111111?style=flat-square&labelColor=555)

[Quick start](#quick-start) · [Preview and apply](#preview-and-apply) · [Permissions](#permissions) · [The TUI](#the-tui) · [Docs](#docs) · [Development](#development)

</div>

<br />

## Quick start

The plugin needs an OpenCode V2 host and Sketchbook CLI 0.14.0 or later (`sketchbook capabilities` shipped in 0.10.0). The CLI it bundles covers `sketchbook init` in a folder without a project. OpenCode supplies `@opencode/plugin` (an optional peer); to import the plugin outside OpenCode, for example in your own tests, install `@opencode/plugin` `>=2.4.3 <3` yourself. The minimum OpenCode host version is not yet verified (see [Status and evidence](#status-and-evidence)).

1. **Install the plugin.** Add `@usesketchbook/opencode-plugin` to the plugins in your OpenCode configuration (`opencode.json`):

   ```json
   { "plugin": ["@usesketchbook/opencode-plugin"] }
   ```

   Restart OpenCode.
2. **Add the CLI to your project** so your pinned version is what runs:

   ```sh
   npm install --save-dev @usesketchbook/cli
   ```

3. **Verify what loaded.** In a session, call the `sketchbook capabilities` tool. It returns the manifest of the engine the plugin resolved for your location — the engine source (`project` or `bundled`), its path and its version. If the manifest is missing or incompatible, the plugin reports a single compatibility error instead of registering a partial tool set.

The plugin needs no configuration and never writes your project or global OpenCode config; permissions run through OpenCode's own permission settings.

## What you get

| Surface | What you get |
| --- | --- |
| **Tools** | A `sketchbook` tool namespace, one tool per command in the engine's capabilities manifest, plus `sketchbook capabilities` and `sketchbook apply_preview`. You don't have to name Sketchbook in a prompt: the namespace tells the agent to use these tools for design-system changes, and `tokens` and `apply_preview` are always listed. Interactive-only commands get native TUI/Desktop experiences instead. |
| **Previews** | Mutating commands that support `--dry-run` preview by default and return a preview ID and fingerprint; apply revalidates before it writes ([Preview and apply](#preview-and-apply)). |
| **Skills** | The shared Sketchbook agent catalog as OpenCode skills — 14 in this release's bundled baseline ([Skills, commands, and subagents](#skills-commands-and-subagents)). |
| **Slash commands** | 12 `/sketchbook-*` commands in this release's bundled baseline, generated from the same catalog. |
| **Subagents** | 9 native subagents in this release's bundled baseline, one per agent brief in the catalog. |
| **TUI** | Palette commands for status, running operations and the preview/apply flow ([The TUI](#the-tui)). |
| **Typed RPC** | A programmatic interface with typed, coded errors ([RPC and experimental Desktop](#rpc-and-experimental-desktop)). |
| **Permissions** | Risk-mapped `sketchbook.*` actions composed with OpenCode's built-in `edit` and `external_directory` actions ([Permissions](#permissions)). |

The CLI stays the source of truth: the plugin registers what the engine's manifest describes and does not reimplement Sketchbook operations.

## Preview and apply

Mutating operations that support `--dry-run` follow a two-step flow:

1. **Preview.** The tool runs the operation as a dry run, stores the plan in a preview store keyed by an operation ID, and records a SHA-256 fingerprint of the plan plus the exact operation (root, engine version, command, arguments).
2. **Apply.** `sketchbook apply_preview` re-runs the same operation as a dry run. Only if the fresh fingerprint matches the stored one does it apply for real.

Apply is rejected as stale (`SKETCHBOOK_STALE_PREVIEW`) when the preview is unknown, already applied, made in a different location, made with a different engine version, or when the project changed since the preview was made. Marked-stale previews are never applied; make a new preview instead. One mutation runs at a time per project location, and a preview created in one project cannot be applied in another.

## Permissions

The plugin composes OpenCode's built-in permission prompts with custom `sketchbook.*` actions, so you can allow or prompt on Sketchbook separately from general file edits:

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
| `sketchbook.engine` | Running a project-local engine (engine trust) |
| `edit`, `external_directory` | Composed on top: a real file write also asserts `edit`, and targets outside the active location also assert `external_directory` |

Risk comes from the selected subcommand first, then the command, then a conservative mutation-based default for older manifests. A dry run still asserts `sketchbook.run`, engine trust and path-boundary prompts, but not the write actions; the real write asks once. Sketchbook tools are never a way around OpenCode's own boundaries; on OpenCode 2.4.5 (December 13, 2026), a denied `sketchbook.mutate` ask produced zero engine runs ([RC verification](https://github.com/Davecelot/sketchbook/blob/main/docs/research/rc-verification-2026-12-13.md)).

## Skills, commands, and subagents

The plugin embeds the shared Sketchbook agent catalog as OpenCode surfaces: skills, `/sketchbook-*` slash commands, and one native subagent per skill agent brief. All of it is generated from the same catalog source the Harness — the tools that read your sources, generate outputs, and run checks — renders other client projections from; nothing is copied by hand. Project-owned skills and subagents take precedence: the plugin skips any skill or subagent name your location already provides. Its commands all start with `sketchbook-`, so they never replace OpenCode's built-in commands such as `/init`.

<details>
<summary><b>Engine discovery and the capabilities manifest</b></summary>

### Engine discovery

When OpenCode loads the plugin in a location, the plugin resolves which Sketchbook CLI to run:

1. **Project engine.** If the location has a `package.json`, the plugin resolves `@usesketchbook/cli` from it, the way Node resolves any dependency. Your project's pinned version is what runs.
2. **Bundled engine.** Without a project, the plugin falls back to the `@usesketchbook/cli` it ships as a dependency. This is what makes `sketchbook init` work in an empty directory.

Every tool result and RPC response reports which engine ran (`source: "project" | "bundled"` with its path and version), so you can always tell where an operation came from.

### The capabilities manifest

The plugin never hard-codes the CLI's command list. It runs `sketchbook capabilities --json` and validates the returned manifest: the automation protocol version, the JSON envelope version, and a machine-readable description of every command — arguments, options, subcommands, whether it mutates, its risk level, and whether it supports `--dry-run`.

Validation is all-or-nothing. A missing, malformed, or version-incompatible manifest raises a single compatibility error (`SKETCHBOOK_INCOMPATIBLE_MANIFEST`) instead of registering a partial tool set. In practice this means:

- **New CLI commands** appear in the plugin without a plugin release, as long as the protocol and envelope versions are unchanged.
- **Protocol or metadata changes** need a new plugin version; the old one refuses to guess.

Registration itself uses a bundled baseline manifest generated from the CLI at plugin build time, so loading the plugin never executes a project-local engine. Operations and the `sketchbook capabilities` tool load and validate the active engine on first use, then cache it per location and engine version.

</details>

## The TUI

When the host exposes TUI APIs, the plugin registers three palette commands over the shared RPC surface:

| Palette command | What it does |
| --- | --- |
| `sketchbook.status` | Shows the resolved engine, its version, and a summary of registered surfaces. |
| `sketchbook.operations` | Lists running Sketchbook operations with their progress. |
| `sketchbook.apply` | Walks the preview/apply flow: pick a command the palette can dry-run without extra input, review its plan, confirm to apply. Cancelling discards the preview. |

Open a session before you run `sketchbook.status` or `sketchbook.apply`: OpenCode shows the plugin's permission prompts (`sketchbook.engine`, `sketchbook.mutate`, …) inside that session. From the home screen, the palette asks you to open one and runs nothing.

On a host without TUI APIs (headless or an older host), setup reports the gap instead of throwing, and nothing is registered.

## RPC and experimental Desktop

For programmatic clients, the plugin exposes a typed RPC interface (`SketchbookRpc`) with the methods `capabilities`, `run`, `preview`, `apply`, `cancel`, and `status`, and the events `progress` and `operation`. Errors are typed and coded (`SKETCHBOOK_STALE_PREVIEW`, `SKETCHBOOK_TIMEOUT`, `SKETCHBOOK_PERMISSION_DENIED`, …), so clients never parse message text. Import it from `@usesketchbook/opencode-plugin/rpc`. The TUI routes live in `./tui` and the experimental Desktop UI in `./gui-experimental`; the Desktop experience is experimental and its surface may change.

## Status and evidence

The plugin is stable at 0.5.0 and depends on `@usesketchbook/cli` `^0.15.0`. A project can still pin its own CLI from 0.14.0.

Verification for 0.5.0 (December 15, 2026, packed CLI 0.15.0 and plugin 0.5.0, macOS; [release verification record](https://github.com/Davecelot/sketchbook/blob/main/docs/research/release-verification-2026-12-15.md)):

- **173 of 173 plugin unit tests pass**, using a temporary CLI stub.
- **47 of 47 sandbox scenarios pass** against the packed artifacts. The real-host pass was not rerun for this release.

Verification for 0.4.1 (December 14, 2026, packed CLI 0.14.1 and plugin 0.4.1, macOS; [patch verification record](https://github.com/Davecelot/sketchbook/blob/main/docs/research/patch-verification-2026-12-14.md)):

- **173 of 173 plugin unit tests pass.** The unit tests run a temporary CLI stub, so they do not depend on the published package or this checkout (see [Development](#development)).
- **47 of 47 sandbox scenarios pass**: engine resolution (pinned, bundled, older CLIs), previews that write nothing, preview/apply agreement, stale and cross-project preview rejection, call order for concurrent writes, and permission-risk mapping.

Verification for 0.4.0 (December 13, 2026, packed CLI 0.14.0 and plugin 0.4.0, macOS; [RC verification record](https://github.com/Davecelot/sketchbook/blob/main/docs/research/rc-verification-2026-12-13.md)):

- **173 of 173 plugin unit tests passed**, under the same temporary-stub condition.
- **47 of 47 sandbox scenarios passed.** For 20 commands, the preview listed exactly the files the apply wrote. Writes started together ran in the order they were called, and stale previews were refused.
- **Verified on a real OpenCode 2.4.5 host** (the latest real-host verification) running on its shared background service: in a folder that held only `opencode.json`, an agent previewed and applied `init` with the blank starter through the tools; the palette's status showed CLI 0.14.0; and the `/sketchbook-*` commands appeared beside OpenCode's own `/init`.

Earlier verification (superseded):

- **7 of 7 sandbox scenarios passed** (November 30, 2026) against the then-published npm artifacts: engine fallback and project-engine discovery, preview with no writes, stale-preview rejection, preview reuse and cross-project rejection, and permission-risk mapping. [Release checklist](https://github.com/Davecelot/sketchbook/blob/main/docs/opencode-plugin-release.md)
- **Verified on a real OpenCode Desktop 2.4.3 host** (December 2, 2026, before 0.4.0): the plugin loaded without compatibility errors; tools were found without naming Sketchbook; a mutation previewed and applied through `sketchbook.apply_preview` with one `sketchbook.mutate` ask on the write; the palette completed a no-input preview/apply in an open session and asked to open one from the home screen; and a plain design request used the plugin from start to finish.
- **167 of 167 plugin unit tests passed** (December 3, 2026), with the same temporary-stub condition as above.
- **7 of 7 sandbox scenarios passed** (December 5, 2026) against the packed CLI 0.12.0 and plugin 0.2.0 artifacts: engine fallback and project-engine discovery, preview with no writes, stale-preview rejection, preview reuse and cross-project rejection, and permission-risk mapping. [Release checklist](https://github.com/Davecelot/sketchbook/blob/main/docs/opencode-plugin-release.md)
- **Loaded on a real OpenCode 2.4.4 host** (December 5, 2026) in an isolated session: no compatibility error, no engine execution at setup, and Code Mode's `tools.sketchbook.capabilities({})` returned a valid manifest resolving CLI 0.12.0. Full surface registration still needs a visual check on the published package.

Not yet verified for 0.5.0: Windows and Linux, the Desktop GUI beyond the registration checks, deeper TUI behavior beyond the palette flows and tool invocation, and the minimum OpenCode version the plugin supports. [Agent compatibility map](https://github.com/Davecelot/sketchbook/blob/main/docs/agent-compatibility.md)

## Development

From the repository root:

```sh
npm install
npm run build --workspace @usesketchbook/opencode-plugin
npm test --workspace @usesketchbook/opencode-plugin
```

The plugin is built as an npm workspace under `plugins/opencode`. Unit tests use a temporary CLI stub so they do not depend on the published package or the current checkout.

Two npm scripts cover the plugin locally (there is no hosted CI; the Git pre-push hook runs `test:plugin` alongside the other gates):

```sh
npm run test:plugin   # build and test the plugin
npm run check:plugin  # regenerate the baselines from the CLI, fail if they drifted, then build and test
```

### Sandbox scenarios

End-to-end scenarios against the packed npm artifacts live in the maintainer's sandbox, outside this repository. They are opt-in and never part of the default checks: `SKETCHBOOK_SANDBOX=<run folder> npm run sandbox:scenarios` runs them. [The release checklist](https://github.com/Davecelot/sketchbook/blob/main/docs/opencode-plugin-release.md) explains how to set up a run and where this step belongs.

Two generated files in `src/generated/` must stay in sync with the CLI (`npm run sync --workspace @usesketchbook/opencode-plugin` regenerates both; the `check:plugin` script fails when they drift):

- `baseline-manifest.ts` — the tool registry baseline, generated from `sketchbook capabilities --json`.
- `catalog-baseline.ts` — the skills/commands/subagents baseline, generated from the harness agent catalog.

## Docs

- [Plugins guide on Sketchbook Docs](https://sketchbook-docs.vercel.app/plugins/opencode/) for a walkthrough of installing, verifying and using the plugin.
- [Release checklist](https://github.com/Davecelot/sketchbook/blob/main/docs/opencode-plugin-release.md) for how the CLI and plugin ship together.
- [Agent compatibility](https://github.com/Davecelot/sketchbook/blob/main/docs/agent-compatibility.md) for what is verified per client, including the OpenCode entries.
