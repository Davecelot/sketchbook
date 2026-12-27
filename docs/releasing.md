# Releasing Sketchbook

This runbook is for maintainers. Contributors don’t need to update the public changelog when they open a pull request.

## Pre-release checks

Run the complete release gate from a clean tree before you tag or publish:

```sh
npm run verify:release
```

That gate covers the normal `verify` checks plus the harness typecheck, the starter reference sync, the OpenCode plugin baselines, the agent plugin catalog and tests, and the docs-site browser tests. For a component-only change, `npm run verify` is the faster pre-merge gate.

## Update the public changelog

1. Write the notes in [GitHub Releases](https://github.com/Davecelot/sketchbook/releases). Follow the [content guidelines](./content-guidelines.md): lead with what changes for readers, link to any migration steps, and qualify claims with their limits or evidence. GitHub Releases is the source of truth for the notes.
2. Once the GitHub release and its matching [npm package version](https://www.npmjs.com/package/@usesketchbook/cli?activeTab=versions) are both public, run these commands from the repository root:

   ```sh
   npm run build:harness
   node apps/docs/scripts/sync-changelog.mjs
   ```

3. Review and commit the updated [changelog snapshot](../apps/docs/content/changelog/index.md). The next docs deployment picks up the change.

Run the same sync after editing published release notes. Regular docs builds read the checked-in snapshot without contacting GitHub or npm for release data.

## Releasing Sketchbook Studio

`@usesketchbook/studio` is the optional local dashboard. Publish it after the CLI that provides `sketchbook studio`.

1. Keep `apps/studio/package.json` at the Studio version you will publish. The first public version is `0.1.0`.
2. Pack and inspect what ships:

   ```sh
   npm pack --dry-run --workspace @usesketchbook/studio
   ```

   The package ships `dist/`, the README, and the LICENSE.

3. Publish with the default tag:

   ```sh
   npm publish --workspace @usesketchbook/studio
   ```

4. Tag `studio-v<version>` and create a GitHub Release that is **not** marked Latest, so the CLI release stays Latest.
5. After the GitHub release and the matching npm version are both public, sync the changelog with the commands above.

## Releasing the OpenCode plugin

`@usesketchbook/opencode-plugin` ships on its own schedule after the CLI it was built against. See the [OpenCode plugin release checklist](./opencode-plugin-release.md).

## Releasing the agent plugin

`@usesketchbook/agent-plugin` ships on its own schedule after the CLI it was built against. See the [agent plugin release checklist](./agent-plugin-release.md). Tag those releases `agent-plugin-v<version>`.
