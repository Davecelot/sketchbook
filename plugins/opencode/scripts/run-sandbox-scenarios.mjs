// The sandbox lives outside this repository so that default checks never depend on it.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

if (!process.env.SKETCHBOOK_SANDBOX) {
  console.error("Set SKETCHBOOK_SANDBOX to the sandbox run folder that holds plugin-scenarios.mjs.");
  console.error("See docs/opencode-plugin-release.md for how to set up a run folder.");
  process.exit(1);
}

const sandbox = resolve(process.env.SKETCHBOOK_SANDBOX);
const runner = join(sandbox, "plugin-scenarios.mjs");

if (!existsSync(runner)) {
  console.error(`Sandbox scenario runner not found at ${runner}.`);
  console.error("Copy plugin-scenarios.mjs, fixtures/ and old/ from the last run folder (docs/opencode-plugin-release.md).");
  process.exit(1);
}

const result = spawnSync(process.execPath, [runner, ...process.argv.slice(2)], {
  cwd: sandbox,
  stdio: "inherit",
  env: { ...process.env, SKB_ROOT: process.env.SKB_ROOT ?? sandbox },
});
process.exit(result.status ?? 1);
