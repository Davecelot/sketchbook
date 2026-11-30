// Opt-in helper: runs the sketchbook-test sandbox scenarios against the packed
// artifacts. The sandbox lives outside this repository, so default CI never
// depends on it. Run from the repository root:
//   npm run sandbox:scenarios
// Override the sandbox location with SKETCHBOOK_SANDBOX (default: the
// sketchbook-test checkout beside this repository).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const sandbox = resolve(repoRoot, process.env.SKETCHBOOK_SANDBOX ?? "../sketchbook-test");
const runner = join(sandbox, "run-scenarios.sh");

if (!existsSync(runner)) {
  console.error(`Sandbox scenario runner not found at ${runner}.`);
  console.error("Clone or update the sketchbook-test checkout next to this repository, or set SKETCHBOOK_SANDBOX to its location.");
  process.exit(1);
}

const result = spawnSync("sh", [runner], { cwd: sandbox, stdio: "inherit" });
process.exit(result.status ?? 1);
