// Guards: plugin releases keep their own tag prefix and npm package in the
// generated changelog, so an opencode-plugin release can never be mistaken
// for a CLI v0.1.x version. The generator ships with the docs app only, so
// these guards are checkout-only and load it dynamically.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { sourceRepoOnly } from './helpers.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const generator = `${ROOT}apps/docs/scripts/sync-changelog.mjs`;

interface ChangelogSync {
  parseReleaseTag: (tag: string) => { plugin: boolean; version: string } | null;
  pluginPackage: string;
}

const load = async (): Promise<ChangelogSync> => {
  await access(generator);
  return import(generator) as Promise<ChangelogSync>;
};

test('plugin release tags map to the plugin package and their own version', sourceRepoOnly, async () => {
  const { parseReleaseTag } = await load();
  assert.deepEqual(parseReleaseTag('opencode-plugin-v0.1.1'), { plugin: true, version: '0.1.1' });
  assert.deepEqual(parseReleaseTag('opencode-plugin-v0.1.0-rc.1'), { plugin: true, version: '0.1.0-rc.1' });
});

test('CLI release tags stay unprefixed and map to the CLI package', sourceRepoOnly, async () => {
  const { parseReleaseTag } = await load();
  assert.deepEqual(parseReleaseTag('v0.10.0'), { plugin: false, version: '0.10.0' });
  assert.deepEqual(parseReleaseTag('v0.1.0'), { plugin: false, version: '0.1.0' });
});

test('unknown tag shapes are rejected', sourceRepoOnly, async () => {
  const { parseReleaseTag } = await load();
  assert.equal(parseReleaseTag('release-0-7-0'), null);
  assert.equal(parseReleaseTag('vNotSemver'), null);
});

test('the plugin package name matches the published package', sourceRepoOnly, async () => {
  const { pluginPackage } = await load();
  assert.equal(pluginPackage, '@usesketchbook/opencode-plugin');
});
