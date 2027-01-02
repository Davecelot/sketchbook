<div align="center">

<img src="https://raw.githubusercontent.com/Davecelot/sketchbook/main/brand/sketchbook-icon.svg" alt="Sketchbook" width="96" height="96" />

# @usesketchbook/agent-plugin

Use a Sketchbook design system from Cursor, Grok Build, and other Agent Plugins clients. The plugin ships an MCP server with nine allowlisted tools, plus skills, rules, slash commands, and edit-guard hooks.

[![npm version](https://img.shields.io/npm/v/@usesketchbook/agent-plugin?style=flat-square&labelColor=555)](https://www.npmjs.com/package/@usesketchbook/agent-plugin?activeTab=readme)
[![Sketchbook CLI](https://img.shields.io/badge/CLI-%5E0.18.0-3d85c6?style=flat-square&labelColor=555)](https://www.npmjs.com/package/@usesketchbook/cli?activeTab=readme)
[![License](https://img.shields.io/badge/License-MIT-6aa84f?style=flat-square&labelColor=555)](https://github.com/Davecelot/sketchbook/blob/main/plugins/agent/LICENSE)

</div>

## What this plugin is

`@usesketchbook/agent-plugin` brings Sketchbook into Agent Plugins-compatible MCP hosts. The CLI stays the source of truth. The plugin runs allowlisted CLI commands and returns their results. Write tools preview first and apply only after you confirm.

The current package is on [npm](https://www.npmjs.com/package/@usesketchbook/agent-plugin). It needs Node `^22.18 || >=24` and depends on `@usesketchbook/cli` `^0.18.0`. A project should still pin its own CLI. Interactive Cursor and Grok Build GUI loading is not yet verified; see [Status and evidence](#status-and-evidence).

## Capabilities

| Surface | What you get |
| --- | --- |
| **Tools** | Nine MCP tools. Seven are read-only: `sketchbook_status`, `sketchbook_doctor`, `sketchbook_check`, `sketchbook_list`, `sketchbook_measure`, `sketchbook_audit_css`, `sketchbook_audit_page`. Two preview and confirm: `sketchbook_generate`, `sketchbook_add`. |
| **Excluded commands** | `approve`, `remove`, `upgrade`, `publish`, `git`, and shell passthrough are unavailable. |
| **Skills** | 14 skills copied from `harness/templates/agent-catalog`. |
| **Rules** | 11 rules copied from the same catalog. |
| **Slash commands** | `status`, `check`, `generate`, and `add`. |
| **Hooks** | Edit guards on `Write`, `Edit`, `MultiEdit`, and `StrReplace`. |

`sketchbook_check` cannot pass `--fix`. `sketchbook_measure` cannot pass `--shots` or `--propose`. `sketchbook_audit_css` always runs as a dry run.

Write tools follow a two-step flow:

1. **Preview.** Call `sketchbook_generate` or `sketchbook_add` without `confirm`. The tool returns a preview id and the plan. Nothing is written.
2. **Apply.** Call the same tool again with `confirm` set to that preview id. The plugin rebuilds the fingerprint and applies only if it still matches.

A preview is rejected as stale when it is unknown, already applied, made in a different location, or when the project changed since the preview was made. Make a new preview instead.

`sketchbook generate` has no CLI `--dry-run`. The plugin preview fingerprints the sources and lists the outputs generate rebuilds, then applies only if that fingerprint still matches.

The MCP server accepts only the nine allowlisted tools. Path arguments must stay inside the workspace. Leading-dash positionals are rejected. The CLI is spawned with `shell: false`.

| Hook | What it blocks |
| --- | --- |
| `hooks/guard-generated.mjs` | Writes to generated outputs such as `generated/css/tokens.css` |
| `hooks/guard-decisions.mjs` | Edits that rewrite an accepted decision record |

Hook commands quote `${CURSOR_PLUGIN_ROOT}`. Invalid or non-object JSON stdin exits `2`. Coverage depends on the client loading the plugin hooks.

## What composes it

| Part | Role |
| --- | --- |
| **MCP server** | `bin/sketchbook-mcp.mjs` speaks NDJSON over stdio. The workspace root is `SKETCHBOOK_ROOT`, then `CURSOR_PROJECT_DIR`, then the current directory. |
| **Manifests** | `plugin.json`, `mcp.json`, and `.cursor-plugin/plugin.json` for Agent Plugins and Cursor. |
| **Hooks** | `hooks/hooks.json` registers the two edit guards. |
| **Synced catalog** | `skills/`, `rules/`, and `commands/` copied from the shared agent catalog. |
| **Shared plugin core** | Engine resolution, path checks, and preview fingerprints from `harness/plugin-core`. |

The plugin resolves the CLI in this order: the project’s `@usesketchbook/cli` when `package.json` is present, then the CLI the plugin depends on.

## Install, configure, and verify

1. **Install the plugin.**

   ```sh
   npm i @usesketchbook/agent-plugin
   ```

2. **Configure the client** to launch the stdio server:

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

   You can also add this repository as a plugin marketplace, or point the client at `plugins/agent`. Cursor loads `.cursor-plugin/plugin.json`. The MCP server starts `bin/sketchbook-mcp.mjs` over stdio.

3. **Pin the project CLI** so the version you chose is what runs:

   ```sh
   npm install --save-dev @usesketchbook/cli
   ```

4. **Verify the connection.** Call the `sketchbook_status` tool. It returns the Sketchbook project status from the engine the plugin resolved. If the tool is missing, the client did not start the MCP server. Confirm the client started `npx sketchbook-mcp` or `bin/sketchbook-mcp.mjs`, then reload the plugin.

The plugin needs no extra configuration file beyond the manifests it ships. It never writes your client config.

| Client | What this package ships | What is verified |
| --- | --- | --- |
| Cursor | `.cursor-plugin/plugin.json`, skills, rules, commands, hooks, MCP | Manifest validation and hook scripts on Linux. Interactive Cursor GUI loading is unverified. |
| Grok Build | Agent Plugins manifests and MCP | Same Linux checks. Interactive Grok Build GUI loading is unverified. |
| Other Agent Plugins-compatible MCP hosts | `plugin.json`, `mcp.json`, `npx sketchbook-mcp` | NDJSON MCP smoke checks on Linux. Host-specific GUI loading is unverified. |

## Status and evidence

Verified December 23, 2026, on Linux against merged `main` commit `9ca8650ef7dd78cf0a6f44068285d11a5a96a8e3`, plugin `0.1.0`, CLI `^0.15.0`:

- **19 of 19 plugin tests pass.**
- Manifest validation reports `manifests ok`.
- NDJSON MCP checks cover `initialize`, `tools/list`, `sketchbook_status`, and generate preview/confirm.
- Hook smoke checks exit `2` on a protected generated path.

Plugin `0.1.1` kept the same Linux packed-artifact checks. Recorded December 23, 2026: `initialize` returned `serverInfo.version: "0.1.1"`, `tools/list` returned 9 tools, `sketchbook_status` returned `ok: true`, generate preview wrote nothing, and `hooks/guard-generated.mjs` exited `2`. The workspace test run that day reported 23 of 23 agent plugin tests. See the [0.1.1 changelog](https://github.com/Davecelot/sketchbook/blob/main/apps/docs/content/changelog/index.md).

`0.1.2` restores the brand icon, bumps the package version, and depends on `@usesketchbook/cli` `^0.16.0`. `0.1.3` ships the rewritten README. `0.1.4` depends on `@usesketchbook/cli` `^0.17.0`. `0.1.5` depends on `@usesketchbook/cli` `^0.18.0`. Interactive Cursor GUI loading, interactive Grok Build GUI loading, macOS, and Windows remain unverified. [Agent compatibility map](https://github.com/Davecelot/sketchbook/blob/main/docs/agent-compatibility.md)

## Development

From the repository root:

```sh
npm ci
npm run build --workspace @usesketchbook/agent-plugin
npm test --workspace @usesketchbook/agent-plugin
npm run validate --workspace @usesketchbook/agent-plugin
```

```sh
npm run test:plugin
npm run check:plugin
```

`test:plugin` builds and tests both plugins. `check:plugin` regenerates the OpenCode baselines and the agent catalog, fails if they drifted, then builds and tests. Skills and rules are copied by `npm run sync:catalog --workspace @usesketchbook/agent-plugin`.

## Relationship to the Sketchbook CLI

The plugin is an adapter. It discovers the Sketchbook CLI, runs allowlisted commands, and returns the CLI envelope. Approvals, upgrades, and the full command set stay on `sketchbook`.

| Package or site | Role | README | Package | Guide |
| --- | --- | --- | --- | --- |
| [`@usesketchbook/cli`](https://www.npmjs.com/package/@usesketchbook/cli) | CLI, harness, and reference library | [Root README](https://github.com/Davecelot/sketchbook/blob/main/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/cli) | [CLI reference](https://github.com/Davecelot/sketchbook/blob/main/docs/cli.md) |
| [`@usesketchbook/studio`](https://www.npmjs.com/package/@usesketchbook/studio) | Local dashboard on `127.0.0.1` | [Studio README](https://github.com/Davecelot/sketchbook/blob/main/apps/studio/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/studio) | [Studio guide](https://sketchbook-docs.vercel.app/guides/studio/) |
| [`@usesketchbook/agent-plugin`](https://www.npmjs.com/package/@usesketchbook/agent-plugin) | This Agent Plugins package | [Agent plugin README](https://github.com/Davecelot/sketchbook/blob/main/plugins/agent/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/agent-plugin) | [Agent plugin guide](https://sketchbook-docs.vercel.app/plugins/agent/) |
| [`@usesketchbook/opencode-plugin`](https://www.npmjs.com/package/@usesketchbook/opencode-plugin) | OpenCode tools, skills, and permissions | [OpenCode plugin README](https://github.com/Davecelot/sketchbook/blob/main/plugins/opencode/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/opencode-plugin) | [OpenCode plugin guide](https://sketchbook-docs.vercel.app/plugins/opencode/) |
| [Sketchbook Docs](https://sketchbook-docs.vercel.app) | Public guides and demos | — | — | [Docs home](https://sketchbook-docs.vercel.app/) |

- [Release checklist](https://github.com/Davecelot/sketchbook/blob/main/docs/agent-plugin-release.md)
- [Agent compatibility](https://github.com/Davecelot/sketchbook/blob/main/docs/agent-compatibility.md)
- [MIT license](https://github.com/Davecelot/sketchbook/blob/main/plugins/agent/LICENSE)
