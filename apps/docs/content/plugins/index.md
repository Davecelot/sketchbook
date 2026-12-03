---
title: "Plugins"
description: "Use Sketchbook directly inside a coding tool as a plugin, instead of driving the CLI by hand."
order: 0
---

A Sketchbook plugin teaches your coding tool about the design system: it discovers the Sketchbook engine, reads what it can do, and registers the matching tools, skills, and commands in your client. The CLI stays the source of truth — the plugin doesn't reimplement Sketchbook operations, it adapts them, with previews and permissions handled through your client's own settings.

## Available plugins

| Plugin | Client | Status | Guide |
| --- | --- | --- | --- |
| `@usesketchbook/opencode-plugin` | OpenCode V2 | Stable (`0.1.4`) | [OpenCode plugin](/plugins/opencode/) |

## Before you start

The plugin reads the Sketchbook engine's `capabilities` manifest, which ships in **`@usesketchbook/cli` 0.10.0 and later**. Older CLI versions cannot drive the plugin. You don't need to install the CLI yourself first — the plugin ships a bundled engine and prefers your project's own copy when your project has one.

## Next step

[Install the OpenCode plugin](/plugins/opencode/#install).
