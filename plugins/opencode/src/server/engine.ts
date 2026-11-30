import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface ResolvedEngine {
  source: "project" | "bundled";
  path: string;
  version: string;
}

export function resolveEngine(root: string): ResolvedEngine {
  const project = resolveProjectEngine(root);
  if (project) return project;
  return resolveBundledEngine();
}

function resolveProjectEngine(root: string): ResolvedEngine | undefined {
  const packageJson = join(root, "package.json");
  if (!existsSync(packageJson)) return undefined;
  try {
    const req = createRequire(packageJson);
    const cliPath = req.resolve("@usesketchbook/cli/harness/cli.mjs");
    return { source: "project", path: cliPath, version: manifestVersion(cliPath) };
  } catch {
    return undefined;
  }
}

function resolveBundledEngine(): ResolvedEngine {
  const req = createRequire(import.meta.url);
  const cliPath = req.resolve("@usesketchbook/cli/harness/cli.mjs");
  return { source: "bundled", path: cliPath, version: manifestVersion(cliPath) };
}

// The CLI entry point lives at <package>/harness/cli.mjs, so the manifest is
// always one directory above it. Reading it directly avoids requiring the
// package to export "./package.json", which older published engines do not.
function manifestVersion(cliPath: string): string {
  const manifestPath = join(dirname(cliPath), "..", "package.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { version?: string };
  if (!manifest.version) {
    throw new Error(`Sketchbook CLI manifest at ${manifestPath} has no version`);
  }
  return manifest.version;
}
