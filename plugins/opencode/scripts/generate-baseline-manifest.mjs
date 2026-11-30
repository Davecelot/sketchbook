// Generates the baseline manifest used to register tools without executing a
// project-local engine when the plugin loads. Run from the repository root:
//   npm run generate:baseline --workspace @usesketchbook/opencode-plugin
import { spawnSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const pluginRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const repoRoot = join(pluginRoot, "..", "..");
const cli = join(repoRoot, "harness", "cli.mjs");
const out = join(pluginRoot, "src", "generated", "baseline-manifest.ts");

const result = spawnSync(process.execPath, [cli, "capabilities", "--json"], {
  cwd: repoRoot,
  encoding: "utf8",
  stdio: ["ignore", "pipe", "pipe"],
});

if (result.status !== 0) {
  throw new Error(`sketchbook capabilities failed (${result.status}): ${result.stderr || result.stdout}`);
}

const manifest = JSON.parse(result.stdout).data;
if (manifest.protocolVersion !== "1.0.0" || manifest.envelopeVersion !== 1) {
  throw new Error(`Unexpected baseline protocol ${manifest.protocolVersion}/${manifest.envelopeVersion}`);
}

const source = `// Generated from \`sketchbook capabilities --json\`; do not edit by hand.
import type { CapabilitiesManifest } from "../shared/manifest.js";

export const BASELINE_MANIFEST: CapabilitiesManifest = ${JSON.stringify(manifest, null, 2)};
`;

await mkdir(dirname(out), { recursive: true });
await writeFile(out, source);
console.log(`baseline manifest written to ${out}`);
