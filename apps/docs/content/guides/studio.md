---
title: "Open Sketchbook Studio"
description: "Run the local Studio dashboard for a Sketchbook workspace on 127.0.0.1."
order: 45
---

Sketchbook Studio is a local dashboard for one design-system workspace. Use it when you want to inspect components, tokens, evidence, and decisions in a browser without leaving the machine.

Install the optional package, then start Studio from the project folder:

```sh
npm install -D @usesketchbook/studio
npx sketchbook studio
```

Studio needs `@usesketchbook/cli` 0.16.0 or later. It opens `http://127.0.0.1:4317` by default. Pass `--port`, `--root`, or `--no-open` when you need a different port, project folder, or a server that does not launch a browser. The only allowed host is `127.0.0.1`.

## What you can do

- **Overview** shows the workspace and components that need attention.
- **Components** lists contracts. Open a row to preview the component, change its controls, and copy the snippet.
- **Evidence** shows recorded results, charts, and pages of findings.
- **Tokens** shows the token map. Edit a semantic token file or export CSS, then confirm before Studio writes.
- **Logs** runs allowlisted `sketchbook` commands and streams the output. Commands that support `--dry-run` preview first; `generate` and `add` write only after you confirm.
- **Terminal** starts an optional local shell. Studio uses a native PTY when one is available. If a PTY cannot start, it falls back to a pipe session and a command field.
- **Decisions** renders `spec/decisions/DECISIONS.md`.

## Limits

Studio is local-only. It refuses any bind address other than `127.0.0.1`. The terminal is optional: if neither a native PTY nor the Python PTY adapter is available, the pipe fallback still runs commands, without a full interactive terminal.

If `sketchbook studio` says the package is missing, install `@usesketchbook/studio` in the same project and run the command again.
