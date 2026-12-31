<div align="center">

<img src="https://raw.githubusercontent.com/Davecelot/sketchbook/main/brand/sketchbook-icon.svg" alt="Sketchbook" width="96" height="96" />

# @usesketchbook/studio

Local dashboard for one Sketchbook workspace. Studio binds `127.0.0.1` only.

[![npm version](https://img.shields.io/npm/v/@usesketchbook/studio?style=flat-square&labelColor=555)](https://www.npmjs.com/package/@usesketchbook/studio?activeTab=readme)
[![Sketchbook CLI](https://img.shields.io/badge/CLI-%5E0.16.0-3d85c6?style=flat-square&labelColor=555)](https://www.npmjs.com/package/@usesketchbook/cli?activeTab=readme)
[![License](https://img.shields.io/badge/License-MIT-6aa84f?style=flat-square&labelColor=555)](https://github.com/Davecelot/sketchbook/blob/main/apps/studio/LICENSE)

</div>

## What Studio is

Sketchbook Studio is the optional browser dashboard for a design-system project. You start it with `sketchbook studio` or `sketchbook-studio`. It serves the current workspace on this machine so you can inspect components, tokens, evidence, and decisions without leaving the project folder.

Studio needs `@usesketchbook/cli` 0.16.0 or later, which adds the `sketchbook studio` command. The current Studio package is on [npm](https://www.npmjs.com/package/@usesketchbook/studio). Contracts that contain `examples[]` need CLI 0.17.0: CLI 0.16.2 rejects that field. It runs on this machine. The only allowed host is `127.0.0.1`. There is no hosted dashboard and no account.

## What you can do with it

| View | What you can do |
| --- | --- |
| **Overview** | See workspace status and the components that need attention. |
| **Components** | List contracts. Open a row to use the component inspector: a live preview, **Controls**, and the **Snippet**. |
| **Evidence** | Read recorded check findings, charts, and pages of results. |
| **Tokens** | Browse the token map. Edit a writable `*.tokens.json` file under `spec/tokens/`, preview the write, then confirm. **Export JSON** and **Export CSS** download the current tokens through `GET /api/tokens/export`. Only a token write asks you to confirm. |
| **Logs** | Run allowlisted `sketchbook` commands and read the streamed output. The command-logs dock shows the latest run. |
| **Terminal** | Open an optional local shell. Studio uses a native PTY when one is available. If a PTY cannot start, it falls back to a pipe session and a command field. |
| **Decisions** | Read `spec/decisions/DECISIONS.md`. |

Studio runs these CLI commands: `status`, `doctor`, `check`, `list`, `measure`, `audit-css`, `audit-page`, `tokens presets`, `tokens diff`, `tokens impact`, `generate`, and `add`. `generate` and `add` preview first and write only after you confirm. Commands such as `approve`, `remove`, `upgrade`, and `init` stay on the CLI.

## What composes it

| Part | Role |
| --- | --- |
| **Local HTTP server** | Serves the dashboard and JSON APIs on `127.0.0.1`. Default port `4317`. Port `0` picks a free port. |
| **Event stream** | `/api/events` streams command progress to the Logs view. |
| **WebSocket** | `/api/terminal/socket` carries the optional terminal session. |
| **Reference Web Components** | The UI is built from Sketchbook elements such as `sb-sidebar`, `sb-tabs`, and `sb-button`. |
| **Optional PTY adapter** | Uses `node-pty` when it is installed, otherwise a Python PTY, otherwise the pipe fallback. |

Studio refuses any bind address other than `127.0.0.1`. Path arguments stay inside the workspace.

## Install, launch, and verify

Install the optional package in the Sketchbook project, then start Studio from that folder:

```sh
npm install -D @usesketchbook/studio
npx sketchbook studio
```

You can also run the package binary:

```sh
npx sketchbook-studio
```

| Flag | What it does |
| --- | --- |
| `--port <n>` | Port on `127.0.0.1` (default `4317`; `0` picks a free port) |
| `--root <dir>` | Project root (default: current folder) |
| `--host <addr>` | Bind address. Only `127.0.0.1` is allowed |
| `--open` | Open the dashboard in a browser (default) |
| `--no-open` | Start the server without opening a browser |
| `--json` | Print `{ url, host, port, root }` |
| `--help` | Show `sketchbook-studio` usage |

```sh
npx sketchbook studio --port 4317 --no-open
npx sketchbook studio --root .
```

**Verify it works.** The terminal prints `Sketchbook Studio http://127.0.0.1:4317`. Open that URL. Overview should show the workspace name and component counts. If `sketchbook studio` says the package is missing, install `@usesketchbook/studio` in the same project and run the command again. If the host is rejected, omit `--host` or pass `--host 127.0.0.1`.

Stop the server with Ctrl+C.

## Relationship to the Sketchbook CLI

Studio is a local view over the same project the CLI owns. The CLI remains the source of truth for init, upgrades, approvals, and the full command set. Studio launches through `sketchbook studio` when `@usesketchbook/studio` is installed, or through `sketchbook-studio` on its own.

| Package or site | Role | README | Package | Guide |
| --- | --- | --- | --- | --- |
| [`@usesketchbook/cli`](https://www.npmjs.com/package/@usesketchbook/cli) | CLI, harness, and reference library | [Root README](https://github.com/Davecelot/sketchbook/blob/main/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/cli) | [CLI reference](https://github.com/Davecelot/sketchbook/blob/main/docs/cli.md) |
| [`@usesketchbook/studio`](https://www.npmjs.com/package/@usesketchbook/studio) | This local dashboard | [Studio README](https://github.com/Davecelot/sketchbook/blob/main/apps/studio/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/studio) | [Studio guide](https://sketchbook-docs.vercel.app/guides/studio/) |
| [`@usesketchbook/agent-plugin`](https://www.npmjs.com/package/@usesketchbook/agent-plugin) | MCP tools and agent catalog for Agent Plugins hosts | [Agent plugin README](https://github.com/Davecelot/sketchbook/blob/main/plugins/agent/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/agent-plugin) | [Agent plugin guide](https://sketchbook-docs.vercel.app/plugins/agent/) |
| [`@usesketchbook/opencode-plugin`](https://www.npmjs.com/package/@usesketchbook/opencode-plugin) | OpenCode tools, skills, and permissions | [OpenCode plugin README](https://github.com/Davecelot/sketchbook/blob/main/plugins/opencode/README.md) | [npm](https://www.npmjs.com/package/@usesketchbook/opencode-plugin) | [OpenCode plugin guide](https://sketchbook-docs.vercel.app/plugins/opencode/) |
| [Sketchbook Docs](https://sketchbook-docs.vercel.app) | Public guides and demos | — | — | [Docs home](https://sketchbook-docs.vercel.app/) |

License: [MIT](https://github.com/Davecelot/sketchbook/blob/main/apps/studio/LICENSE).
