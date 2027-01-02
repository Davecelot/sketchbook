<div align="center">

<img src="https://raw.githubusercontent.com/Davecelot/sketchbook/main/brand/sketchbook-icon.svg" alt="Sketchbook" width="96" height="96" />

# @usesketchbook/opencode-plugin

Use a Sketchbook design system from inside OpenCode. The plugin turns the Sketchbook CLI into OpenCode tools, skills, slash commands, and subagents. Commands that support `--dry-run` preview before they write.

[![npm version](https://img.shields.io/npm/v/@usesketchbook/opencode-plugin?style=flat-square&labelColor=555)](https://www.npmjs.com/package/@usesketchbook/opencode-plugin?activeTab=readme)
[![Sketchbook CLI](https://img.shields.io/badge/CLI-%5E0.18.0-3d85c6?style=flat-square&labelColor=555)](https://www.npmjs.com/package/@usesketchbook/cli?activeTab=readme)
[![License](https://img.shields.io/badge/License-MIT-6aa84f?style=flat-square&labelColor=555)](https://github.com/Davecelot/sketchbook/blob/main/plugins/opencode/LICENSE)

</div>

## What this plugin is

`@usesketchbook/opencode-plugin` is a permission-aware adapter over the Sketchbook CLI. It discovers the engine in your project, reads `sketchbook capabilities`, and registers the matching OpenCode surfaces. The CLI stays the source of truth.

The current package is on [npm](https://www.npmjs.com/package/@usesketchbook/opencode-plugin). It depends on `@usesketchbook/cli` `^0.18.0`. It needs an OpenCode V2 host. `@opencode/plugin` is an optional peer that OpenCode supplies. To import the plugin outside OpenCode, install `@opencode/plugin` `>=2.4.3 <3` yourself. The minimum OpenCode host version is not yet verified; see [Status and evidence](#status-and-evidence).

## Capabilities

| Surface | What you get |
| --- | --- |
| **Tools** | A `sketchbook` namespace with one tool per capabilities command, plus `sketchbook capabilities` and `sketchbook apply_preview`. `tokens` and `apply_preview` are always listed. Interactive-only commands such as `workspace` use native TUI surfaces. |
| **Previews** | Mutating commands that support `--dry-run` preview by default and return a preview ID and fingerprint. Apply revalidates before it writes. |
| **Skills** | 14 skills from the shared Sketchbook agent catalog. |
| **Slash commands** | 12 `/sketchbook-*` commands generated from the same catalog. |
| **Subagents** | 9 native subagents, one per agent brief in the catalog. |
| **TUI** | Palette commands `sketchbook.status`, `sketchbook.operations`, and `sketchbook.apply`. |
| **Typed RPC** | `SketchbookRpc` with `capabilities`, `run`, `preview`, `apply`, `cancel`, and `status`. |
| **Permissions** | Risk-mapped `sketchbook.*` actions composed with OpenCode’s `edit` and `external_directory` actions. |

Mutating operations that support `--dry-run` follow a two-step flow:

1. **Preview.** The tool runs the operation as a dry run, stores the plan keyed by an operation ID, and records a SHA-256 fingerprint of the plan plus the exact operation.
2. **Apply.** `sketchbook apply_preview` re-runs the same operation as a dry run. Only if the fresh fingerprint matches the stored one does it apply for real.

Apply is rejected as stale (`SKETCHBOOK_STALE_PREVIEW`) when the preview is unknown, already applied, made in a different location, made with a different engine version, or when the project changed since the preview was made. Make a new preview instead. One mutation runs at a time per project location.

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
| `edit`, `external_directory` | A real file write also asserts `edit`; targets outside the active location also assert `external_directory` |

A dry run still asserts `sketchbook.run`, engine trust, and path-boundary prompts. The real write asks once. On OpenCode 2.4.5 (December 13, 2026), a denied `sketchbook.mutate` ask produced zero engine runs. [RC verification](https://github.com/Davecelot/sketchbook/blob/main/docs/research/rc-verification-2026-12-13.md)

Project-owned skills and subagents take precedence: the plugin skips any skill or subagent name your location already provides. Its commands start with `sketchbook-`, so they sit beside OpenCode’s built-in commands such as `/init`.

## What composes it

| Part | Role |
| --- | --- |
| **Plugin entrypoint** | `src/index.ts` registers tools, RPC, catalog surfaces, and edit-guard hooks. |
| **Shared plugin core** | Engine resolution, path checks, and preview fingerprints from `harness/plugin-core`. |
| **Generated baselines** | `src/generated/baseline-manifest.ts` from `sketchbook capabilities --json`, and `src/generated/catalog-baseline.ts` from the harness agent catalog. |
| **TUI and RPC exports** | `@usesketchbook/opencode-plugin/rpc`, `./tui`, and experimental `./gui-experimental`. |

When OpenCode loads the plugin, it resolves the CLI in this order:

1. **Project engine.** If the location has a `package.json`, the plugin resolves `@usesketchbook/cli` from it. Your project’s pinned version is what runs.
2. **Bundled engine.** Without a project CLI, the plugin uses the `@usesketchbook/cli` it depends on. That is what makes `sketchbook init` work in an empty directory.

Every tool result reports which engine ran (`source: "project"` or `"bundled"`, with path and version). Registration uses the bundled baseline so loading the plugin never executes a project-local engine. Operations and `sketchbook capabilities` load and validate the active engine on first use.

A missing, malformed, or version-incompatible manifest raises `SKETCHBOOK_INCOMPATIBLE_MANIFEST` and registers no partial tool set. New CLI commands appear without a plugin release while the protocol and envelope versions stay the same.

## Install, configure, and verify

The plugin needs no Sketchbook configuration file and never writes your project or global OpenCode config. Permissions run through OpenCode’s own settings.

1. **Add the plugin** to `opencode.json`. Current OpenCode V2 reads the `plugins` array:

   ```json
   {
     "plugins": ["@usesketchbook/opencode-plugin"]
   }
   ```

   Restart OpenCode if the tools are not listed.

2. **Pin the project CLI** so the version you chose is what runs:

   ```sh
   npm install --save-dev @usesketchbook/cli
   ```

3. **Verify what loaded.** In a session, call the `sketchbook capabilities` tool. It returns the engine source, path, version, and command list. If the manifest is missing or incompatible, the plugin reports `SKETCHBOOK_INCOMPATIBLE_MANIFEST` and registers no tools.

Open a session before you run `sketchbook.status` or `sketchbook.apply`. From the home screen, the palette asks you to open a session and runs nothing. On a host without TUI APIs, setup reports the gap and registers no palette commands.

For programmatic clients, import `@usesketchbook/opencode-plugin/rpc`. Errors are typed and coded (`SKETCHBOOK_STALE_PREVIEW`, `SKETCHBOOK_TIMEOUT`, `SKETCHBOOK_PERMISSION_DENIED`, and the other `SKETCHBOOK_*` codes). The Desktop UI in `./gui-experimental` is experimental.

## Status and evidence

Verification for 0.5.0 (December 15, 2026, packed CLI 0.15.0 and plugin 0.5.0, macOS; [release verification record](https://github.com/Davecelot/sketchbook/blob/main/docs/research/release-verification-2026-12-15.md)):

- **173 of 173 plugin unit tests pass**, using a temporary CLI stub.
- **47 of 47 sandbox scenarios pass** against the packed artifacts. The real-host pass was not rerun for that release.

Verification for 0.4.0 (December 13, 2026, packed CLI 0.14.0 and plugin 0.4.0, macOS; [RC verification record](https://github.com/Davecelot/sketchbook/blob/main/docs/research/rc-verification-2026-12-13.md)):

- **173 of 173 plugin unit tests passed.**
- **47 of 47 sandbox scenarios passed.**
- **Verified on a real OpenCode 2.4.5 host:** in a folder that held only `opencode.json`, an agent previewed and applied `init` with the blank starter; the palette’s status showed CLI 0.14.0; and the `/sketchbook-*` commands appeared beside OpenCode’s own `/init`.

`0.6.0` restores the brand icon and depends on CLI `^0.16.0`. `0.6.1` ships the rewritten README. `0.7.0` depends on CLI `^0.17.0`. `0.8.0` depends on CLI `^0.18.0`. The latest real-host evidence remains December 13, 2026 on OpenCode 2.4.5 with plugin 0.4.0. Windows, Linux, the Desktop GUI beyond registration checks, deeper TUI behavior, and the minimum OpenCode version remain unverified. [Agent compatibility map](https://github.com/Davecelot/sketchbook/blob/main/docs/agent-compatibility.md)

## Development

From the repository root:

```sh
npm ci
npm run build --workspace @usesketchbook/opencode-plugin
npm test --workspace @usesketchbook/opencode-plugin
```

Unit tests use a temporary CLI stub. `npm run test:plugin` builds and tests both plugins. `npm run check:plugin` regenerates the baselines, fails if they drifted, then builds and tests.

End-to-end sandbox scenarios live outside this repository: `SKETCHBOOK_SANDBOX=<run folder> npm run sandbox:scenarios`. The [release checklist](https://github.com/Davecelot/sketchbook/blob/main/docs/opencode-plugin-release.md) explains a run.

`npm run sync --workspace @usesketchbook/opencode-plugin` regenerates:

- `src/generated/baseline-manifest.ts`
- `src/generated/catalog-baseline.ts`

## Relationship to the Sketchbook CLI

The plugin registers what the engine’s capabilities manifest describes. It does not reimplement Sketchbook operations. Approvals and the interactive workspace stay on the CLI or the TUI.

| Package or site | Role | README | Package | Guide |
| --- | --- | --- | --- | --- |
| [`@usesketchbook/cli`](https://www.npmjs.com/package/@usesketchbook/cli) | CLI, harness, and reference library | [Root README](https://github.com/Davecelot/sketchbook/blob/main/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/cli) | [CLI reference](https://github.com/Davecelot/sketchbook/blob/main/docs/cli.md) |
| [`@usesketchbook/studio`](https://www.npmjs.com/package/@usesketchbook/studio) | Local dashboard on `127.0.0.1` | [Studio README](https://github.com/Davecelot/sketchbook/blob/main/apps/studio/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/studio) | [Studio guide](https://sketchbook-docs.vercel.app/guides/studio/) |
| [`@usesketchbook/agent-plugin`](https://www.npmjs.com/package/@usesketchbook/agent-plugin) | MCP tools and agent catalog for Agent Plugins hosts | [Agent plugin README](https://github.com/Davecelot/sketchbook/blob/main/plugins/agent/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/agent-plugin) | [Agent plugin guide](https://sketchbook-docs.vercel.app/plugins/agent/) |
| [`@usesketchbook/opencode-plugin`](https://www.npmjs.com/package/@usesketchbook/opencode-plugin) | This OpenCode package | [OpenCode plugin README](https://github.com/Davecelot/sketchbook/blob/main/plugins/opencode/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/opencode-plugin) | [OpenCode plugin guide](https://sketchbook-docs.vercel.app/plugins/opencode/) |
| [Sketchbook Docs](https://sketchbook-docs.vercel.app) | Public guides and demos | — | — | [Docs home](https://sketchbook-docs.vercel.app/) |

- [OpenCode plugin guide](https://sketchbook-docs.vercel.app/plugins/opencode/)
- [Release checklist](https://github.com/Davecelot/sketchbook/blob/main/docs/opencode-plugin-release.md)
- [MIT license](https://github.com/Davecelot/sketchbook/blob/main/plugins/opencode/LICENSE)
