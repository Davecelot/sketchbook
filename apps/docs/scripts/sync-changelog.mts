import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

interface Release {
  tag_name: string;
  published_at: string | null;
  draft: boolean;
  prerelease: boolean;
  body: string | null;
}

const { name, repository } = JSON.parse(await readFile('package.json', 'utf8')) as {
  name: string;
  repository: { url: string };
};
const repo = new URL(repository.url.replace(/^git\+/, '').replace(/\.git$/, ''));
const releaseApi = `https://api.github.com/repos${repo.pathname}/releases`;
const destination = 'apps/docs/content/changelog/index.md';
const pageSize = 100;
const versionTag = /^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;
// Plugin releases use a prefixed tag so they can never collide with the CLI's
// own v0.1.x history; the npm link targets the plugin package.
export const pluginPackage = '@usesketchbook/opencode-plugin';
export const pluginVersionTag = new RegExp(`^opencode-plugin-v(\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?)$`);
export const agentPluginPackage = '@usesketchbook/agent-plugin';
export const agentPluginVersionTag = new RegExp(`^agent-plugin-v(\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?)$`);
export const studioPackage = '@usesketchbook/studio';
export const studioVersionTag = new RegExp(`^studio-v(\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?)$`);

/** Maps a release tag to its package and npm version, or null when it is not a release tag. */
export function parseReleaseTag(
  tag: string,
): { plugin: boolean; version: string; packageName?: string } | null {
  const plugin = tag.match(pluginVersionTag);
  if (plugin?.[1]) return { plugin: true, version: plugin[1], packageName: pluginPackage };
  const agent = tag.match(agentPluginVersionTag);
  if (agent?.[1]) return { plugin: true, version: agent[1], packageName: agentPluginPackage };
  const studio = tag.match(studioVersionTag);
  if (studio?.[1]) return { plugin: true, version: studio[1], packageName: studioPackage };
  const cli = tag.match(versionTag);
  if (cli?.[1]) return { plugin: false, version: cli[1] };
  return null;
}

/** Numeric compare of dotted release versions, newest first; ties keep the input order. */
function compareReleaseVersions(a: { version: string }, b: { version: string }): number {
  const parse = (version: string) => version.split('.').map(Number);
  const left = parse(a.version);
  const right = parse(b.version);
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const delta = (left[i] ?? 0) - (right[i] ?? 0);
    if (delta) return -delta;
  }
  return 0;
}

/** Splits release tags into the CLI timeline first, then the plugin timelines, newest version first. */
export function groupReleases(tags: string[]): { cli: string[]; plugin: string[]; agent: string[]; studio: string[] } {
  const timelines = { cli: [] as string[], plugin: [] as string[], agent: [] as string[], studio: [] as string[] };
  const parsed = new Map(
    tags
      .map((tag) => [tag, parseReleaseTag(tag)] as const)
      .filter(([, release]) => release !== null),
  );
  timelines.cli = tags
    .filter((tag) => parsed.get(tag)?.plugin === false)
    .sort((a, b) => compareReleaseVersions(parsed.get(a)!, parsed.get(b)!));
  timelines.plugin = tags
    .filter((tag) => parsed.get(tag)?.packageName === pluginPackage)
    .sort((a, b) => compareReleaseVersions(parsed.get(a)!, parsed.get(b)!));
  timelines.agent = tags
    .filter((tag) => parsed.get(tag)?.packageName === agentPluginPackage)
    .sort((a, b) => compareReleaseVersions(parsed.get(a)!, parsed.get(b)!));
  timelines.studio = tags
    .filter((tag) => parsed.get(tag)?.packageName === studioPackage)
    .sort((a, b) => compareReleaseVersions(parsed.get(a)!, parsed.get(b)!));
  return timelines;
}

/** Demotes every ATX heading in release notes by two levels, leaving fenced code blocks untouched. */
export function demoteHeadings(body: string): string {
  let inFence = false;
  return body
    .split('\n')
    .map((line) => {
      if (/^\s*(?:```|~~~)/.test(line)) inFence = !inFence;
      if (inFence) return line;
      const heading = /^(#{1,4})\s/.exec(line);
      const hashes = heading?.[1];
      return hashes ? `##${hashes}${line.slice(hashes.length)}` : line;
    })
    .join('\n');
}

async function getJson<T>(url: string, accept: string): Promise<T> {
  const response = await fetch(url, { headers: { accept }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}. The changelog was not updated.`);
  return (await response.json()) as T;
}

async function main(): Promise<void> {
  const { versions } = await getJson<{ versions: Record<string, unknown> }>(
    `https://registry.npmjs.org/${encodeURIComponent(name)}`,
    'application/vnd.npm.install-v1+json'
  );
  const { versions: pluginVersions } = await getJson<{ versions: Record<string, unknown> }>(
    `https://registry.npmjs.org/${encodeURIComponent(pluginPackage)}`,
    'application/vnd.npm.install-v1+json'
  );
  let agentVersions: Record<string, unknown> = {};
  try {
    ({ versions: agentVersions } = await getJson<{ versions: Record<string, unknown> }>(
      `https://registry.npmjs.org/${encodeURIComponent(agentPluginPackage)}`,
      'application/vnd.npm.install-v1+json'
    ));
  } catch {
    agentVersions = {};
  }
  let studioVersions: Record<string, unknown> = {};
  try {
    ({ versions: studioVersions } = await getJson<{ versions: Record<string, unknown> }>(
      `https://registry.npmjs.org/${encodeURIComponent(studioPackage)}`,
      'application/vnd.npm.install-v1+json'
    ));
  } catch {
    studioVersions = {};
  }
  const releases: Release[] = [];
  for (let page = 1; ; page++) {
    const batch = await getJson<Release[]>(`${releaseApi}?per_page=${pageSize}&page=${page}`, 'application/vnd.github+json');
    releases.push(...batch);
    if (batch.length < pageSize) break;
  }

  const date = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' });
  const releaseEntry = ({ tag_name: tag, body, published_at: published, prerelease }: Release & { published_at: string }): string[] => {
    const release = parseReleaseTag(tag);
    const publishedVersions = release?.packageName === agentPluginPackage
      ? agentVersions
      : release?.packageName === studioPackage
        ? studioVersions
        : release?.plugin
          ? pluginVersions
          : versions;
    if (!release || !Object.hasOwn(publishedVersions, release.version)) {
      console.warn(`Skipping ${tag}: no matching public npm version.`);
      return [];
    }
    const { plugin: isPlugin, version } = release;
    const packageName = release.packageName ?? (isPlugin ? pluginPackage : name);
    const tagPath = encodeURIComponent(tag);
    const links = [
      `[GitHub release ${tag}](${repo}/releases/tag/${tagPath})`,
      `[Tagged source ${tag}](${repo}/tree/${tagPath})`,
      `[npm package ${version}](https://www.npmjs.com/package/${packageName}/v/${encodeURIComponent(version)})`
    ];
    const notes = body?.replace(/\r\n?/g, '\n').trim();
    return [
      `### ${tag}\n\n${date.format(new Date(published))}${prerelease ? ' · Prerelease' : ''}\n\n${links.join(' · ')}${
        notes ? `\n\n${demoteHeadings(notes)}` : ''
      }`
    ];
  };
  const published = releases
    .filter((release): release is Release & { published_at: string } => !release.draft && !!release.published_at)
    .sort((a, b) => b.published_at.localeCompare(a.published_at) || b.tag_name.localeCompare(a.tag_name));
  const timelines = groupReleases(published.map(({ tag_name }) => tag_name));
  const render = (tags: string[]) => tags.flatMap((tag) => releaseEntry(published.find((r) => r.tag_name === tag)!));
  const cliEntries = render(timelines.cli);
  const pluginEntries = render(timelines.plugin);
  const agentEntries = render(timelines.agent);
  const studioEntries = render(timelines.studio);
  const entries = [`## Sketchbook CLI`, ...cliEntries, `## OpenCode plugin`, ...pluginEntries, `## Agent plugin`, ...agentEntries, `## Sketchbook Studio`, ...studioEntries];

  if (!cliEntries.length && !pluginEntries.length && !agentEntries.length && !studioEntries.length) {
    throw new Error('No published GitHub releases with matching npm versions. The changelog was not updated.');
  }

  await writeFile(destination, `---
title: Changelog
description: See what changed in Sketchbook CLI, OpenCode plugin, agent plugin, and Studio releases and find the matching code and package.
source: Generated by apps/docs/scripts/sync-changelog.mts
---

Sketchbook publishes release timelines for the CLI, the OpenCode plugin, the agent plugin, and Studio, each newest first. Links to this docs site point to the current documentation. Use the tagged source to browse files from a specific release.

${entries.join('\n\n')}\n`);
  console.log(
    `Synced ${cliEntries.length + pluginEntries.length + agentEntries.length + studioEntries.length} releases to ${destination} (CLI ${cliEntries.length}, plugin ${pluginEntries.length}, agent ${agentEntries.length}, studio ${studioEntries.length})`
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
