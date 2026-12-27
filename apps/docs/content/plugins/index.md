---
title: "Plugins"
description: "Use Sketchbook directly inside a coding tool as a plugin, instead of driving the CLI by hand."
order: 0
---

Use a Sketchbook plugin when you want your coding tool to run Sketchbook tools itself: it discovers the Sketchbook CLI engine — the CLI copy the plugin resolves and runs — and registers the matching tools, skills, and commands in your client. The CLI stays the source of truth — the plugin doesn't reimplement Sketchbook operations, it adapts them, with previews handled before writes.

## Available plugins

| Plugin | Client | Status | Guide |
| --- | --- | --- | --- |
| `@usesketchbook/opencode-plugin` | OpenCode V2 | Stable (`0.5.0`); next release `0.6.0` | [OpenCode plugin](/plugins/opencode/) |
| `@usesketchbook/agent-plugin` | Cursor, Grok Build, Agent Plugins-compatible MCP hosts | `0.1.1` | [Agent plugin](/plugins/agent/) |

Both plugins depend on `@usesketchbook/cli` `^0.15.0`. Each plugin prefers the CLI installed in your project and falls back to the CLI it depends on when the project has none. See the [OpenCode plugin](/plugins/opencode/) and the [agent plugin](/plugins/agent/) for how each one resolves the CLI.

## Before you start

The OpenCode plugin reads the Sketchbook engine's `capabilities` manifest, which ships in **`@usesketchbook/cli` 0.10.0 and later**. Older CLI versions cannot drive that plugin. The agent plugin requires CLI `^0.15.0`. You don't need to install the CLI yourself first — each plugin depends on a CLI and prefers your project's own copy when your project has one.

## Next step

[Install the OpenCode plugin](/plugins/opencode/#install) or [install the agent plugin](/plugins/agent/#install).
