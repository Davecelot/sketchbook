# Releasing the OpenCode plugin

This runbook is for maintainers shipping `@usesketchbook/cli` and `@usesketchbook/opencode-plugin` together. It extends [the Sketchbook release runbook](./releasing.md), which covers the public changelog.

The order matters: the plugin reads the CLI's `capabilities` manifest and validates its protocol versions, so a plugin release always follows the CLI release it was built against. Nothing in this runbook is automated; every step is a person's decision.

## 1. Publish the new CLI first

The plugin depends on CLI features (notably `sketchbook capabilities`), and the npm version the plugin's dependency range resolves to must actually have them.

1. Bump the CLI version in the root `package.json` and `harness/manifest.json` to match. A new `capabilities` surface is a minor bump; a patch bump needs no plugin range change. Use your judgment for what the release contains.
2. The plugin's dependency range (`plugins/opencode/package.json`, `dependencies["@usesketchbook/cli"]`) stays on the latest **published** CLI until the plugin publish step: a caret range on 0.x pins the minor, and the new version is not on npm until this release publishes it, so a range naming the new minor cannot install locally yet. After the CLI publishes, set the range to the new minor in step 3 (for example `^0.14.0` for a 0.14.0 CLI). A patch bump within the same minor needs no range change.
3. Regenerate the plugin's baselines from the new CLI and commit them with the release:

   ```sh
   npm run sync --workspace @usesketchbook/opencode-plugin
   npm run check:plugin
   ```

4. Run `npm run verify:release` from a clean tree before publishing (SB-0120 in `spec/decisions/DECISIONS.md`: release gates run locally; SB-0173 adds only a dependency-audit workflow). Then publish and tag the CLI, and follow [the changelog runbook](./releasing.md).

## 2. Verify the real OpenCode installation before publishing

Verify the packed artifacts against a real OpenCode install, not the test doubles the unit tests use. There is no prerelease round-trip: the verification happens on the packed artifacts before the stable publish. The plugin scenarios do this: they load the installed plugin from the packed artifacts and run it end to end against temporary projects.

- **Opt-in locally.** The scenarios live in the maintainer's sandbox (`~/Desktop/Extras/sketchbook-test`), not in this repository, so default checks never depend on them. The sandbox is a plain folder, not a git checkout. Each run gets its own folder named `runs/<YYYY-MM-DD>-<short-commit>/`; the runner is `plugin-scenarios.mjs` in that folder, copied with `fixtures/` and `old/` from your last run folder. To run it on new artifacts:
  1. Pack both packages into a scratch folder: `npm pack` and `npm pack --workspace @usesketchbook/opencode-plugin`. If the plugin's CLI range still names the published CLI, set it to the new range in an unpacked copy of the plugin and repack, so the run tests what you will publish.
  2. In a new run folder, copy `plugin-scenarios.mjs`, `fixtures/` and `old/` (the older CLI it already holds) from the last run, and unpack the CLI to `unpack/cli/`.
  3. Install the plugin with the new CLI in `plugin/installed/`: add an npm `overrides` entry that points `@usesketchbook/cli` at the CLI tarball, then `npm i <plugin tarball> @opencode/plugin`. Install the plugin as the repository has it, with no override, in `plugin/unpinned/`. Scenario X13 uses that copy to show which CLI npm resolves.
  4. Run it from this repository's root:

     ```sh
     SKETCHBOOK_SANDBOX=<run folder> SKB_CLI_TGZ=<cli tarball> npm run sandbox:scenarios
     ```

     Add scenario ids to rerun only those (`npm run sandbox:scenarios -- X3 X13`). The older-CLI scenarios also read `usesketchbook-cli-<version>.tgz` from the root of this repository.
- **What to expect.** On December 14, 2026, 47 of 47 scenarios passed against artifacts packed from `6de49b63`, with the plugin's range set to `^0.14.0`. They cover engine resolution, previews that write nothing, stale and cross-project preview rejection, permission-risk mapping, call order for concurrent writes, timeouts, skills, commands and subagents, and older CLIs. Results are written to `reports/plugin-results.jsonl` in the run folder. Date the claims you make and link the run. On December 14, 2026, 47 of 47 scenarios also passed against packed CLI 0.14.1 and plugin 0.4.1 from `2cf22e95` ([patch verification record](./research/patch-verification-2026-12-14.md)), and on December 15, 2026 against packed CLI 0.15.0 and plugin 0.5.0 ([release verification record](./research/release-verification-2026-12-15.md)).
- **Also verify by hand** in your own OpenCode install: the plugin loads without compatibility errors, `sketchbook capabilities` reports the engine you expect, one mutation previews and applies through `sketchbook apply_preview`, and permission prompts name the `sketchbook.*` actions.

## 3. Publish the plugin stable

1. Bump the plugin version in `plugins/opencode/package.json` to the target stable version, set `dependencies["@usesketchbook/cli"]` to the new CLI's range (a patch within the minor keeps the existing range; a new minor uses `^<minor>.0`), then refresh the lockfile (`npm install`).
2. Build and test:

   ```sh
   npm run check:plugin
   ```

3. Pack and inspect what ships (`npm pack --workspace @usesketchbook/opencode-plugin`); the package ships `dist/`, the README and the LICENSE.
4. Publish with the default tag:

   ```sh
   npm publish --workspace @usesketchbook/opencode-plugin
   ```

5. Update the changelog for both packages per [the changelog runbook](./releasing.md).
6. Record any sandbox run you cited in the release notes with its date and report path.

A prerelease (`--tag next`) is still allowed when a change genuinely needs a wider trial before a stable version — for example an uncertain plugin SDK change — but it is the exception, not the default flow (SB-0128).
