// Guards: plugin releases keep their own tag prefix and npm package in the
// generated changelog, so an opencode-plugin release can never be mistaken
// for a CLI v0.1.x version.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReleaseTag, pluginPackage } from '../../apps/docs/scripts/sync-changelog.mjs';

test('plugin release tags map to the plugin package and their own version', () => {
  assert.deepEqual(parseReleaseTag('opencode-plugin-v0.1.1'), { plugin: true, version: '0.1.1' });
  assert.deepEqual(parseReleaseTag('opencode-plugin-v0.1.0-rc.1'), { plugin: true, version: '0.1.0-rc.1' });
});

test('CLI release tags stay unprefixed and map to the CLI package', () => {
  assert.deepEqual(parseReleaseTag('v0.10.0'), { plugin: false, version: '0.10.0' });
  assert.deepEqual(parseReleaseTag('v0.1.0'), { plugin: false, version: '0.1.0' });
});

test('unknown tag shapes are rejected', () => {
  assert.equal(parseReleaseTag('release-0-7-0'), null);
  assert.equal(parseReleaseTag('vNotSemver'), null);
});

test('the plugin package name matches the published package', () => {
  assert.equal(pluginPackage, '@usesketchbook/opencode-plugin');
});
