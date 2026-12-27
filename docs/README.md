# Sketchbook documentation

Start with the public Docs when you want to use Sketchbook. Use the repository guides and records below to trace how it works and what has been tested.

- [Public documentation](https://sketchbook-docs.vercel.app/) for guides, CLI commands, and interactive examples.
- [Quickstart](https://sketchbook-docs.vercel.app/start/quickstart/) for creating a project and [getting started](./getting-started.md) for the first changes inside it.
- [Choosing token names](https://sketchbook-docs.vercel.app/guides/choosing-token-names/) for naming options and a vocabulary reference.
- [CLI reference](./cli.md) for commands and [agent compatibility](./agent-compatibility.md) for project guidance, diagnostics, and hook coverage.
- [Sketchbook Studio](https://sketchbook-docs.vercel.app/guides/studio/) for the local dashboard on `127.0.0.1`.
- [Harness catalog](https://sketchbook-docs.vercel.app/harness/) to install the recommended skills or pick individual workflows.
- [OpenCode plugin](https://sketchbook-docs.vercel.app/plugins/opencode/) for installing the plugin that brings Sketchbook into OpenCode.
- [Agent plugin](https://sketchbook-docs.vercel.app/plugins/agent/) for installing the plugin that brings Sketchbook into Cursor, Grok Build, and other Agent Plugins clients.
- [API standard](./api-standard.md), [design-file documentation](./design-docs/README.md), and [Figma practices](./figma-practices.md) for component and design conventions.
- [Decisions](../spec/decisions/DECISIONS.md) and [simplicity debt](./simplicity-debt.md) for tradeoffs behind the design system.
- [Accessibility audits](./a11y-audits/), [parity audits](./parity-audits/), and [research](./research/) for the evidence behind Sketchbook.
- [Contributor guide](../CONTRIBUTING.md) for the repository map and verification commands. Public site sources live in [`apps/docs/`](../apps/docs/).
- [Release runbook](./releasing.md) for maintainers updating the public changelog, publishing Studio (`studio-v<version>`), the [OpenCode plugin release checklist](./opencode-plugin-release.md) for shipping the OpenCode plugin, and the [agent plugin release checklist](./agent-plugin-release.md) for shipping the agent plugin (publish stable directly after packed-artifact verification; `--tag next` only by exception, SB-0128).
