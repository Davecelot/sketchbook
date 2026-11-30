# @usesketchbook/opencode-plugin

An OpenCode V2 plugin that brings Sketchbook into OpenCode as a first-class way to use the design system.

The plugin is a thin, permission-aware adapter over the Sketchbook CLI. It discovers the project's installed engine, reads its `capabilities` manifest, and registers the matching OpenCode tools, skills, commands, and UI surfaces. The CLI stays the source of truth; the plugin does not reimplement Sketchbook operations.

## How it works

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

### Permissions

The plugin composes OpenCode's built-in permission checks with custom `sketchbook.*` actions, so you can allow or prompt on Sketchbook separately from general file edits:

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
| `sketchbook.engine` | Running a project-local engine (engine trust) |
| `edit`, `external_directory` | Composed on top: file mutations also assert `edit`, and targets outside the active location also assert `external_directory` |

Risk comes from the selected subcommand first, then the command, then a conservative mutation-based default for older manifests. Sketchbook tools are never a way around OpenCode's own boundaries.

## Tool surfaces

### Tools

The plugin registers a `sketchbook` tool namespace, one tool per capabilities command (interactive-only commands get native TUI/Desktop experiences instead), plus:

- `sketchbook capabilities` — return the active engine's full manifest.
- `sketchbook apply_preview` — apply a stored preview after revalidating it (see below).

Mutation tools preview by default and return a preview ID and fingerprint in their metadata.

### Typed RPC

For programmatic clients, the plugin exposes a typed RPC interface (`SketchbookRpc`) with the methods `capabilities`, `run`, `preview`, `apply`, `cancel`, and `status`, and the events `progress` and `operation`. Errors are typed and coded (`SKETCHBOOK_STALE_PREVIEW`, `SKETCHBOOK_TIMEOUT`, `SKETCHBOOK_PERMISSION_DENIED`, …), so clients never parse message text. Import it from `@usesketchbook/opencode-plugin/rpc`; the TUI routes live in `./tui` and the experimental Desktop UI in `./gui-experimental`.

### Skills, commands, and subagents

The plugin embeds the shared Sketchbook agent catalog as OpenCode surfaces: skills, `/sketchbook-*` slash commands, and one native subagent per skill agent brief. All of it is generated from the same catalog source the harness renders other client projections from — nothing is copied by hand. Project-owned skills and commands take precedence: the plugin skips any surface name your location already provides.

## Previews and stale detection

Mutating operations that support `--dry-run` follow a two-step flow:

1. **Preview.** The tool runs the operation as a dry run, stores the plan in a preview store keyed by an operation ID, and records a SHA-256 fingerprint of the plan plus the exact operation (root, engine version, command, arguments).
2. **Apply.** `sketchbook apply_preview` re-runs the same operation as a dry run. Only if the fresh fingerprint matches the stored one does it apply for real.

Apply is rejected as stale (`SKETCHBOOK_STALE_PREVIEW`) when the preview is unknown, already applied, made in a different location, made with a different engine version, or when the project changed since the preview was made. Marked-stale previews are never applied; make a new preview instead. One mutation runs at a time per project location, and a preview created in one project cannot be applied in another.

## Installation and configuration

Install the plugin the way you install any OpenCode V2 npm plugin — add `@usesketchbook/opencode-plugin` to your OpenCode plugins and restart OpenCode. The plugin requires no configuration and never writes your project or global OpenCode config; permissions are managed through OpenCode's own permission settings.

To use the project engine, add the CLI to your project:

```sh
npm install --save-dev @usesketchbook/cli
```

Verify what the plugin sees by calling the `sketchbook capabilities` tool in a session: it returns the manifest of the engine the plugin resolved for your location, engine version included.

## Status

The CLI's `capabilities` command ships in `@usesketchbook/cli` 0.10.0 and later. The plugin is preparing its first prerelease; see [the release checklist](../../docs/opencode-plugin-release.md) for how the packages ship.

## Development

From the repository root:

```sh
npm install
npm run build --workspace @usesketchbook/opencode-plugin
npm test --workspace @usesketchbook/opencode-plugin
```

The plugin is built as an npm workspace under `plugins/opencode`. Unit tests use a temporary CLI stub so they do not depend on the published package or the current checkout.

From the repository root, two npm scripts cover the plugin locally (there is no hosted CI; the pre-push hook runs `test:plugin` alongside the other gates):

```sh
npm run test:plugin   # build and test the plugin
npm run check:plugin  # regenerate the baselines from the CLI, fail if they drifted, then build and test
```

### Sandbox scenarios

End-to-end scenarios against the packed npm artifacts live in a separate `sketchbook-test` checkout. They are opt-in and never part of the default checks. With `sketchbook-test` beside this repository:

```sh
npm run sandbox:scenarios
```

The command runs `run-scenarios.sh` there and writes its report to that checkout's `reports/`. Point `SKETCHBOOK_SANDBOX` at a different checkout when needed. See [the release checklist](../../docs/opencode-plugin-release.md) for where this step belongs.

Two generated files in `src/generated/` must stay in sync with the CLI (`npm run sync --workspace @usesketchbook/opencode-plugin` regenerates both; the `check:plugin` script fails when they drift):

- `baseline-manifest.ts` — the tool registry baseline, generated from `sketchbook capabilities --json`.
- `catalog-baseline.ts` — the skills/commands/subagents baseline, generated from the harness agent catalog.
