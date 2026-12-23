<div align="center">

<img src="https://raw.githubusercontent.com/Davecelot/sketchbook/main/brand/sketchbook-icon.svg" alt="Sketchbook" width="96" height="96" />

# @usesketchbook/agent-plugin

**Use your Sketchbook design system from Cursor, Grok Build, and other Agent Plugins clients.** The plugin ships Sketchbook skills, rules, slash commands, edit-guard hooks, and an MCP server with nine allowlisted tools. Write tools preview first and apply only after you confirm.

<br />

[![npm version](https://img.shields.io/npm/v/@usesketchbook/agent-plugin?style=flat-square&labelColor=555)](https://www.npmjs.com/package/@usesketchbook/agent-plugin?activeTab=readme)
[![Sketchbook CLI](https://img.shields.io/badge/CLI-%5E0.15.0-3d85c6?style=flat-square&labelColor=555)](https://www.npmjs.com/package/@usesketchbook/cli?activeTab=readme)
[![verified on Linux 2026-12-23](https://img.shields.io/badge/verified%20on%20Linux-2026--12--23-6aa84f?style=flat-square&labelColor=555)](#status-and-evidence)
![license](https://img.shields.io/badge/license-MIT-111111?style=flat-square&labelColor=555)

[Quick start](#quick-start) · [What you get](#what-you-get) · [Preview and apply](#preview-and-apply) · [Security](#security) · [Client compatibility](#client-compatibility) · [Development](#development) · [Docs](#docs)

</div>

<br />

## Quick start

The plugin needs Node `^22.18 || >=24` and Sketchbook CLI `^0.15.0`. The CLI it depends on covers a folder that has no project CLI. A project should still pin its own `@usesketchbook/cli`. Interactive Cursor and Grok Build GUI loading is not yet verified (see [Status and evidence](#status-and-evidence)).

1. **Install the plugin.** Pick the path your client supports:

   npm:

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

   Marketplace or git: add this repository as a plugin marketplace, or point the client at `plugins/agent`. The MCP server starts `bin/sketchbook-mcp.mjs` over stdio.

2. **Add the CLI to your project** so your pinned version is what runs:

   ```sh
   npm install --save-dev @usesketchbook/cli
   ```

3. **Verify what loaded.** Call the `sketchbook_status` tool. It returns the Sketchbook project status from the engine the plugin resolved. If the tool is missing, the client did not start the MCP server.

The plugin needs no extra configuration file beyond the manifests it ships. It never writes your client config.

## What you get

| Surface | What you get |
| --- | --- |
| **Tools** | Nine MCP tools. Seven are read-only: `sketchbook_status`, `sketchbook_doctor`, `sketchbook_check`, `sketchbook_list`, `sketchbook_measure`, `sketchbook_audit_css`, `sketchbook_audit_page`. Two preview and confirm: `sketchbook_generate`, `sketchbook_add`. |
| **Excluded commands** | `approve`, `remove`, `upgrade`, `publish`, `git`, and shell passthrough are not available. |
| **Previews** | Write tools return a preview id. Call the same tool again with `confirm` set to that id to apply ([Preview and apply](#preview-and-apply)). |
| **Skills** | 14 skills copied from the shared Sketchbook agent catalog. |
| **Rules** | 11 rules copied from the same catalog. |
| **Slash commands** | 4 commands: `status`, `check`, `generate`, `add`. |
| **Hooks** | Edit guards that block writes to generated outputs and accepted decisions ([Security](#security)). |

The CLI stays the source of truth. The plugin runs allowlisted CLI commands and does not reimplement Sketchbook operations.

`sketchbook_check` cannot pass `--fix`. `sketchbook_measure` cannot pass `--shots` or `--propose`. `sketchbook_audit_css` always runs as a dry run.

## Preview and apply

Write tools follow a two-step flow:

1. **Preview.** Call `sketchbook_generate` or `sketchbook_add` without `confirm`. The tool returns a preview id and the plan. Nothing is written.
2. **Apply.** Call the same tool again with `confirm` set to that preview id. The plugin rebuilds the fingerprint and applies only if it still matches.

A preview is rejected as stale when it is unknown, already applied, made in a different location, or when the project changed since the preview was made. Make a new preview instead.

`sketchbook generate` has no CLI `--dry-run`. The plugin preview fingerprints the sources and lists the outputs generate rebuilds, then applies only if that fingerprint still matches.

## Security

The MCP server accepts only the nine allowlisted tools. Path arguments must stay inside the workspace. Leading-dash positionals are rejected. The CLI is spawned with `shell: false`.

Edit-guard hooks run on `Write`, `Edit`, `MultiEdit`, and `StrReplace`:

| Hook | What it blocks |
| --- | --- |
| `hooks/guard-generated.mjs` | Writes to generated outputs such as `generated/css/tokens.css` |
| `hooks/guard-decisions.mjs` | Edits that rewrite an accepted decision record |

Hook commands quote `${CURSOR_PLUGIN_ROOT}`. Invalid or non-object JSON stdin exits `2`. Coverage depends on the client loading the plugin hooks.

## Client compatibility

| Client | What 0.1.0 ships | What is verified |
| --- | --- | --- |
| Cursor | `.cursor-plugin/plugin.json`, skills, rules, commands, hooks, MCP | Manifest validation and hook scripts on Linux. Interactive Cursor GUI loading is unverified. |
| Grok Build | Agent Plugins manifests and MCP | Same Linux checks. Interactive Grok Build GUI loading is unverified. |
| Other Agent Plugins-compatible MCP hosts | `plugin.json`, `mcp.json`, `npx sketchbook-mcp` | NDJSON MCP smoke checks on Linux. Host-specific GUI loading is unverified. |

Requires Node `^22.18 || >=24`.

## Status and evidence

Verified December 23, 2026, on Linux against merged `main` commit `9ca8650ef7dd78cf0a6f44068285d11a5a96a8e3`, plugin `0.1.0`, CLI `^0.15.0`:

- **19 of 19 plugin tests pass.**
- Manifest validation reports `manifests ok`.
- NDJSON MCP checks cover `initialize`, `tools/list`, `sketchbook_status`, and generate preview/confirm.
- Hook smoke checks exit `2` on a protected generated path.

Not yet verified for 0.1.0: interactive Cursor GUI loading, interactive Grok Build GUI loading, macOS, and Windows. [Agent compatibility map](https://github.com/Davecelot/sketchbook/blob/main/docs/agent-compatibility.md)

## Development

From the repository root:

```sh
npm ci
npm run build --workspace @usesketchbook/agent-plugin
npm test --workspace @usesketchbook/agent-plugin
npm run validate --workspace @usesketchbook/agent-plugin
```

The plugin is built as an npm workspace under `plugins/agent`. The plugin build compiles the harness first, so a fresh clone does not need a separate `npm run build:harness` before building either plugin.

Two npm scripts cover the plugins locally (there is no hosted CI; the Git pre-push hook runs `test:plugin` alongside the other gates):

```sh
npm run test:plugin   # build and test the OpenCode plugin and the agent plugin
npm run check:plugin  # regenerate the OpenCode baselines and the agent catalog, fail if they drifted, then build and test
```

Skills and rules are copied from `harness/templates/agent-catalog` by `npm run sync:catalog --workspace @usesketchbook/agent-plugin`. `check:plugin` fails when `plugins/agent/skills` or `plugins/agent/rules` drift.

## Docs

- [Agent plugin guide on Sketchbook Docs](https://sketchbook-docs.vercel.app/plugins/agent/) for a walkthrough of installing, verifying, and using the plugin.
- [Release checklist](https://github.com/Davecelot/sketchbook/blob/main/docs/agent-plugin-release.md) for how the CLI and agent plugin ship.
- [Agent compatibility](https://github.com/Davecelot/sketchbook/blob/main/docs/agent-compatibility.md) for what is verified per client.
