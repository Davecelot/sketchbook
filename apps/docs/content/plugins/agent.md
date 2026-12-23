---
title: "Agent plugin"
description: "Install @usesketchbook/agent-plugin to give Cursor, Grok Build, and other Agent Plugins clients Sketchbook tools, skills, and commands."
order: 20
---

The agent plugin brings Sketchbook into Cursor, Grok Build, and other Agent Plugins-compatible MCP hosts. It ships the shared Sketchbook skills and rules, four slash commands, edit-guard hooks, and an MCP server with nine allowlisted tools. Write tools preview before they apply.

## Install

Prerequisites:

- **Node `^22.18 || >=24`.**
- **Sketchbook CLI `^0.15.0`.** The plugin depends on that range. If you want your project to pin its own engine, add the CLI to the project (see [Choose the engine](#choose-the-engine)).
- **A client that can load an Agent Plugin or start an MCP stdio server.** Interactive Cursor and Grok Build GUI loading is not yet verified. See [Evidence and limits](#evidence-and-limits).

Install the npm package when your client starts MCP servers from a command:

```terminal
npm i @usesketchbook/agent-plugin
npx sketchbook-mcp
```

You can also add this repository as a plugin marketplace, or point the client at `plugins/agent`. The MCP server starts `bin/sketchbook-mcp.mjs` over stdio. The workspace root is `SKETCHBOOK_ROOT`, then `CURSOR_PROJECT_DIR`, then the current directory.

The plugin requires no extra configuration and never writes your client config.

**Verify the install.** Call the `sketchbook_status` tool. It returns the Sketchbook project status from the engine the plugin resolved. If the tool is missing, the client did not start the MCP server.

## Choose the engine

The plugin resolves which Sketchbook CLI to run in this order:

1. **Project engine.** If the location has a `package.json`, the plugin resolves `@usesketchbook/cli` from it the way Node resolves any dependency. Your project's pinned version is what runs.
2. **Bundled engine.** Without a project CLI, the plugin falls back to the `@usesketchbook/cli` it depends on.

To pin the engine in an existing project:

```terminal
npm install --save-dev @usesketchbook/cli
```

## Use the tools

The plugin registers nine MCP tools.

Read-only:

- `sketchbook_status`
- `sketchbook_doctor`
- `sketchbook_check`
- `sketchbook_list`
- `sketchbook_measure`
- `sketchbook_audit_css`
- `sketchbook_audit_page`

Preview and confirm:

- `sketchbook_generate`
- `sketchbook_add`

`approve`, `remove`, `upgrade`, `publish`, `git`, and shell passthrough are not available. `sketchbook_check` cannot pass `--fix`. `sketchbook_measure` cannot pass `--shots` or `--propose`. `sketchbook_audit_css` always runs as a dry run.

## Preview before applying

Write tools follow a two-step flow:

1. **Preview.** Call `sketchbook_generate` or `sketchbook_add` without `confirm`. The tool returns a preview id and the plan. Nothing is written.
2. **Apply.** Call the same tool again with `confirm` set to that preview id. The plugin rebuilds the fingerprint and applies only if it still matches.

A preview is rejected as stale when it is unknown, already applied, made in a different location, or when the project changed since the preview was made. Make a new preview instead.

`sketchbook generate` has no CLI `--dry-run`. The plugin preview fingerprints the sources and lists the outputs generate rebuilds, then applies only if that fingerprint still matches.

## Skills, rules, commands, and hooks

The plugin ships the shared Sketchbook [agent catalog](/harness/) as files on disk: 14 skills, 11 rules, and 4 slash commands (`status`, `check`, `generate`, `add`). Skills and rules are copied from `harness/templates/agent-catalog`. Nothing is copied by hand.

Edit-guard hooks run on `Write`, `Edit`, `MultiEdit`, and `StrReplace`. `guard-generated.mjs` blocks writes to generated outputs. `guard-decisions.mjs` blocks edits that rewrite an accepted decision. Hook coverage depends on the client loading those hooks.

## Evidence and limits

Verified December 23, 2026, on Linux against merged `main` commit `9ca8650ef7dd78cf0a6f44068285d11a5a96a8e3`, with plugin `0.1.0` and CLI `^0.15.0`. The [agent plugin release checklist](https://github.com/Davecelot/sketchbook/blob/main/docs/agent-plugin-release.md) explains how to repeat the packed-artifact checks.

- **19 of 19 plugin tests passed.**
- Manifest validation reported `manifests ok`.
- NDJSON MCP smoke checks covered `initialize`, `tools/list`, `sketchbook_status`, and generate preview/confirm.
- Hook smoke checks exited `2` on a protected generated path.

Not verified, and stated as such:

- **Interactive Cursor GUI loading.**
- **Interactive Grok Build GUI loading.**
- **macOS and Windows.** The verified run was on Linux.

## Troubleshooting and upgrading

| Symptom | What to do |
| --- | --- |
| `sketchbook_status` is missing | Confirm the client started `npx sketchbook-mcp` or `bin/sketchbook-mcp.mjs`, then reload the plugin. |
| A write tool returns a preview and writes nothing | That is the preview step. Call the same tool again with `confirm` set to the preview id. |
| Apply reports that the preview is stale | The project changed since the preview. Run the write tool again to make a fresh preview, then confirm that one. |
| A path argument is rejected | Keep the path inside the workspace. Paths that escape the workspace are refused. |
| The engine resolved isn't the one you expected | Pin `@usesketchbook/cli` in the project. The plugin prefers the project copy, then the CLI it depends on. |

To upgrade the plugin, update `@usesketchbook/agent-plugin` the way you update any npm dependency, and keep the project CLI on `^0.15.0` or the range the plugin version documents.

Source of truth: `plugins/agent/README.md`, `docs/agent-plugin-release.md`, `plugins/agent/src/`
