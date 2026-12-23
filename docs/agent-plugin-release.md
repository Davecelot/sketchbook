# Releasing the agent plugin

This runbook is for maintainers shipping `@usesketchbook/cli` and `@usesketchbook/agent-plugin`. It extends [the Sketchbook release runbook](./releasing.md), which covers the public changelog.

The order matters: the plugin depends on the CLI range it was built against, so a plugin release always follows the CLI release it needs. Nothing in this runbook is automated; every step is a person's decision.

## 1. Publish the new CLI first

The plugin runs allowlisted CLI commands. The npm version the plugin's dependency range resolves to must actually have them.

1. Bump the CLI version in the root `package.json` and `harness/manifest.json` to match. A patch bump within the same minor needs no plugin range change. A new minor uses `^<minor>.0`.
2. The plugin's dependency range (`plugins/agent/package.json`, `dependencies["@usesketchbook/cli"]`) stays on the latest **published** CLI until the plugin publish step: a caret range on 0.x pins the minor, and the new version is not on npm until this release publishes it, so a range naming the new minor cannot install locally yet. After the CLI publishes, set the range to the new minor in step 3.
3. Refresh the plugin catalog from the harness and commit it with the release:

   ```sh
   npm run sync:catalog --workspace @usesketchbook/agent-plugin
   npm run check:plugin
   ```

4. Run `npm run verify:release` from a clean tree before publishing (SB-0120 in `spec/decisions/DECISIONS.md`: there is no hosted CI; gates run locally). Then publish and tag the CLI, and follow [the changelog runbook](./releasing.md).

## 2. Verify the packed plugin before publishing

Verify the packed artifacts, not only the workspace build.

1. Build, test, and validate:

   ```sh
   npm run check:plugin
   ```

2. Pack and inspect what ships:

   ```sh
   npm pack --dry-run --ignore-scripts --workspace @usesketchbook/agent-plugin
   ```

   The package ships `bin/`, `lib/` (without `lib/test`), `skills/`, `rules/`, `commands/`, `hooks/`, `assets/`, `plugin.json`, `mcp.json`, `.cursor-plugin/`, the README, and the LICENSE.

3. Confirm the manifests:

   ```sh
   npm run validate --workspace @usesketchbook/agent-plugin
   ```

   Expect `manifests ok`. That check covers `plugin.json`, `.cursor-plugin/plugin.json` (including `mcpServers`), `mcp.json`, `hooks/hooks.json`, and `.cursor-plugin/marketplace.json`.

4. Smoke-test the packed tarball outside this repository. Install the tarball in a scratch folder, start `npx sketchbook-mcp`, and send NDJSON for `initialize`, `tools/list`, and `sketchbook_status`. Confirm a generate preview writes nothing, then confirm apply. Run the generated-file hook against a protected path and expect exit `2`.

5. Record the date, platform, commit, test counts, and any unverified limits in the release notes.

## 3. Publish the plugin stable

1. Bump the plugin version in `plugins/agent/package.json`, `plugins/agent/plugin.json`, and `plugins/agent/.cursor-plugin/plugin.json` to the target version. Set `dependencies["@usesketchbook/cli"]` to the published CLI range, then refresh the lockfile (`npm install`).
2. Build and test:

   ```sh
   npm run check:plugin
   ```

3. Pack and inspect what ships (`npm pack --workspace @usesketchbook/agent-plugin`).
4. Diego publishes with 2FA and the default tag:

   ```sh
   npm publish --workspace @usesketchbook/agent-plugin
   ```

5. Tag `agent-plugin-v<version>` and create a GitHub Release that is **not** marked Latest, so the CLI release stays Latest.
6. After the GitHub release and the matching npm version are both public, sync the changelog:

   ```sh
   npm run build:harness
   node apps/docs/scripts/sync-changelog.mjs
   ```

7. Record any packed-artifact run you cited in the release notes with its date and platform.

A prerelease (`--tag next`) is still allowed when a change genuinely needs a wider trial before a stable version, but it is the exception, not the default flow.
