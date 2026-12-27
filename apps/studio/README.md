# Sketchbook Studio

Local dashboard for a Sketchbook workspace. It binds `127.0.0.1` only.

```sh
npm install -D @usesketchbook/studio
sketchbook studio
```

Open `http://127.0.0.1:4317`. Use `--port`, `--root`, and `--no-open` to change the bind, project folder, or browser launch. `--host` accepts only `127.0.0.1`.

Studio needs Sketchbook CLI 0.16.0 or later, which adds the `sketchbook studio` command.

## Views

- **Overview** shows workspace status and components that need attention.
- **Components** lists contracts and opens an inspector with a live preview, controls, and the component snippet.
- **Evidence** shows recorded checks, charts, and pagination.
- **Tokens** maps semantic tokens. You can edit a token file and export CSS after you confirm the write.
- **Logs** streams allowlisted `sketchbook` command output. `generate` and `add` preview with `--dry-run` and write only after you confirm.
- **Terminal** opens an optional local shell. Studio uses a native PTY when one is available and otherwise falls back to a pipe session.
- **Decisions** renders `spec/decisions/DECISIONS.md`.

Studio stays on this machine. It does not publish the dashboard or accept a non-loopback host.
