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
  parseReleaseTag: (tag: string) => { plugin: boolean; version: string; packageName?: string } | null;
  pluginPackage: string;
  agentPluginPackage: string;
  studioPackage: string;
  groupReleases: (tags: string[]) => { cli: string[]; plugin: string[]; agent: string[]; studio: string[] };
  demoteHeadings: (body: string) => string;
}

const load = async (): Promise<ChangelogSync> => {
  await access(generator);
  return import(generator) as Promise<ChangelogSync>;
};

test('plugin release tags map to the plugin package and their own version', sourceRepoOnly, async () => {
  const { parseReleaseTag } = await load();
  assert.deepEqual(parseReleaseTag('opencode-plugin-v0.1.1'), { plugin: true, version: '0.1.1', packageName: '@usesketchbook/opencode-plugin' });
  assert.deepEqual(parseReleaseTag('opencode-plugin-v0.1.0-rc.1'), { plugin: true, version: '0.1.0-rc.1', packageName: '@usesketchbook/opencode-plugin' });
  assert.deepEqual(parseReleaseTag('agent-plugin-v0.1.0'), { plugin: true, version: '0.1.0', packageName: '@usesketchbook/agent-plugin' });
  assert.deepEqual(parseReleaseTag('studio-v0.1.0'), { plugin: true, version: '0.1.0', packageName: '@usesketchbook/studio' });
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

test('the agent plugin package name matches the published package', sourceRepoOnly, async () => {
  const { agentPluginPackage } = await load();
  assert.equal(agentPluginPackage, '@usesketchbook/agent-plugin');
});

test('the Studio package name matches the published package', sourceRepoOnly, async () => {
  const { studioPackage } = await load();
  assert.equal(studioPackage, '@usesketchbook/studio');
});

test('tags are grouped into the CLI timeline first and the plugin timeline second, newest version first', sourceRepoOnly, async () => {
  const { groupReleases } = await load();
  assert.deepEqual(
    groupReleases(['opencode-plugin-v0.1.1', 'unknown-tag', 'v0.10.0', 'opencode-plugin-v0.1.0', 'v0.11.0', 'agent-plugin-v0.1.0', 'studio-v0.1.0']),
    { cli: ['v0.11.0', 'v0.10.0'], plugin: ['opencode-plugin-v0.1.1', 'opencode-plugin-v0.1.0'], agent: ['agent-plugin-v0.1.0'], studio: ['studio-v0.1.0'] }
  );
});

test('release note headings are demoted two levels and fenced code is untouched', sourceRepoOnly, async () => {
  const { demoteHeadings } = await load();
  assert.equal(
    demoteHeadings(['## Changes', '### Fixed', '```md', '# Not a heading', '```', '#### Kept nesting'].join('\n')),
    ['#### Changes', '##### Fixed', '```md', '# Not a heading', '```', '###### Kept nesting'].join('\n')
  );
});
