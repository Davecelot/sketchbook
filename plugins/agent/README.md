# @usesketchbook/agent-plugin

Use Sketchbook from Cursor, Grok Build, and other Agent Plugins clients. The plugin ships the shared Sketchbook skills and rules, a small set of slash commands, edit guards, and an MCP server with nine tools.

## Install

Add this repository as a plugin marketplace, or point the client at `plugins/agent`. The MCP server starts `bin/sketchbook-mcp.mjs` over stdio.

You can also install the npm package:

```sh
npm i @usesketchbook/agent-plugin
npx sketchbook-mcp
```

The plugin depends on `@usesketchbook/cli` `^0.15.0`. A project should still pin its own CLI.

## Tools

Read-only: `sketchbook_status`, `sketchbook_doctor`, `sketchbook_check`, `sketchbook_list`, `sketchbook_measure`, `sketchbook_audit_css`, `sketchbook_audit_page`.

Writes: `sketchbook_generate` and `sketchbook_add` preview first. Call the tool again with `confirm` set to the preview id to apply. A preview is rejected when the project changed.

`approve`, `remove`, `upgrade`, git, publish, and shell passthrough are not available.

`sketchbook generate` has no CLI `--dry-run`. The plugin preview fingerprints the sources and lists the outputs generate rebuilds, then applies only if that fingerprint still matches.

## Develop

From the repository root:

```sh
npm ci
npm run build --workspace @usesketchbook/agent-plugin
npm test --workspace @usesketchbook/agent-plugin
npm run validate --workspace @usesketchbook/agent-plugin
```

The plugin build compiles the harness first, so a fresh clone does not need a separate `npm run build:harness` before building either plugin.

Skills and rules are copied from `harness/templates/agent-catalog` by `npm run sync:catalog --workspace @usesketchbook/agent-plugin`.
