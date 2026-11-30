// Removes development-only artifacts from dist before the package ships.
// Tests stay in the repository and are compiled for `npm test`; they are not
// part of the published package. Run by the `prepack` lifecycle script.
import { readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, "dist");

let removed = 0;

rmSync(join(dist, "test"), { recursive: true, force: true });
removed += 1;

for (const entry of readdirSync(dist)) {
  if (/^tprobe\./.test(entry)) {
    rmSync(join(dist, entry), { force: true });
    removed += 1;
  }
}

process.stdout.write(`prune-pack: removed ${removed} dist artifact group(s)\n`);
