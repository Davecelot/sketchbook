# Sketchbook Studio

Local dashboard for a Sketchbook workspace. It binds `127.0.0.1` only.

```sh
npm install -D @usesketchbook/studio
sketchbook studio
```

Open `http://127.0.0.1:4317`. Use `--port`, `--root`, and `--no-open` to change the bind, project folder, or browser launch.

Studio runs allowlisted `sketchbook` commands, streams their logs, and asks you to confirm `--dry-run` previews before `generate` or `add` writes files. An optional local terminal uses a native PTY when one is available and otherwise falls back to a pipe session.
