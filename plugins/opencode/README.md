# @usesketchbook/opencode-plugin

An OpenCode V2 plugin that brings Sketchbook into OpenCode as a first-class way to use the design system.

The plugin is a thin, permission-aware adapter over the Sketchbook CLI. It discovers the project's installed engine, reads its `capabilities` manifest, and registers the matching OpenCode tools, skills, commands, and UI surfaces. The CLI stays the source of truth; the plugin does not reimplement Sketchbook operations.

## Status

This package is in active development and is not published yet. The current implementation covers the plugin foundation: engine resolution, CLI execution, envelope parsing, manifest validation, and manifest-driven tool registration.

## Development

From the repository root:

```sh
npm install
npm run build --workspace @usesketchbook/opencode-plugin
npm test --workspace @usesketchbook/opencode-plugin
```

The plugin is built as an npm workspace under `plugins/opencode`. Unit tests use a temporary CLI stub so they do not depend on the published package or the current checkout.
