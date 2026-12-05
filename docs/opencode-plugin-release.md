# Releasing the OpenCode plugin

This runbook is for maintainers shipping `@usesketchbook/cli` and `@usesketchbook/opencode-plugin` together. It extends [the Sketchbook release runbook](./releasing.md), which covers the public changelog.

The order matters: the plugin reads the CLI's `capabilities` manifest and validates its protocol versions, so a plugin release always follows the CLI release it was built against. Nothing in this runbook is automated; every step is a person's decision.

## 1. Publish the new CLI first

The plugin depends on CLI features (notably `sketchbook capabilities`), and the npm version the plugin's dependency range resolves to must actually have them.

1. Bump the CLI version in the root `package.json`. A new `capabilities` surface is a minor bump (0.9.x → 0.10.0); use your judgment for what the release contains.
2. The plugin's dependency range (`plugins/opencode/package.json`, `dependencies["@usesketchbook/cli"]`) stays on the latest **published** CLI until step 2 below: a caret range on 0.x pins the minor, and the new version is not on npm until this release publishes it, so a `^0.10.0` range cannot install locally yet. Bump the range to `^0.10.0` in the plugin prerelease step, after this publish.
3. Regenerate the plugin's baselines from the new CLI and commit them with the release:

   ```sh
   npm run sync --workspace @usesketchbook/opencode-plugin
   npm run check:plugin
   ```

4. Run the gates before publishing (see SB-0120 in `spec/decisions/DECISIONS.md`: there is no hosted CI; `npm run verify` is the pre-merge gate). Then publish and tag the CLI, and follow [the changelog runbook](./releasing.md).

## 2. Publish the plugin as a prerelease

Now that the CLI 0.10.0 is public, bump the plugin's dependency to `^0.10.0`.

1. Set the plugin version in `plugins/opencode/package.json` to a prerelease of the target version (for example `0.1.0-rc.1`), with `dependencies["@usesketchbook/cli"]` on `^0.10.0`, then refresh the lockfile (`npm install`).
2. Build and test:

   ```sh
   npm run check:plugin
   ```

3. Pack and inspect what ships (`npm pack --workspace @usesketchbook/opencode-plugin`); the package ships `dist/`, the README and the LICENSE.
4. Publish the prerelease with a dist-tag so it is not mistaken for stable:

   ```sh
   npm publish --workspace @usesketchbook/opencode-plugin --tag next
   ```

## 3. Verify the real OpenCode installation

Before promoting to stable, verify the published packages against a real OpenCode install, not the test doubles the unit tests use. The sandbox scenarios in the separate `sketchbook-test` checkout do this: they install the packed artifacts into a temp project and run the plugin end to end.

- **Opt-in locally.** The sandbox lives outside this repository, so default checks never depend on it. First build the sandbox's installed copy from the packed artifacts, then run the scenarios. With `sketchbook-test` checked out beside this repo:

  ```sh
  (cd ../sketchbook-test && bash run-artifact-check.sh)
  npm run sandbox:scenarios
  ```

  Pass a different location with `SKETCHBOOK_SANDBOX=<path>`.
- **What to expect.** The November 30, 2026 run covered 7 scenarios, all PASS: engine fallback and project-engine discovery, preview with no writes, stale-preview rejection, preview reuse and cross-project rejection, and permission-risk mapping. The report is recorded in that checkout under `reports/scenarios-report.md` alongside the artifacts it tested; date the claims you make and link the run.
- **Also verify by hand** in your own OpenCode install: the plugin loads without compatibility errors, `sketchbook capabilities` reports the engine you expect, one mutation previews and applies through `sketchbook apply_preview`, and permission prompts name the `sketchbook.*` actions.

## 4. Publish stable

1. Set the plugin version to the stable release (drop the prerelease suffix), rerun `npm run check:plugin`, and publish with the default tag:

   ```sh
   npm publish --workspace @usesketchbook/opencode-plugin
   ```

2. Update the changelog for both packages per [the changelog runbook](./releasing.md).
3. Record any sandbox run you cited in the release notes with its date and report path.
