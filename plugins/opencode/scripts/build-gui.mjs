// Builds the experimental Desktop GUI entry as a CommonJS bundle. The
// desktop host loads the `./gui-experimental` entry; the CommonJS build is
// exposed through the `require` condition of that export. Dependencies stay
// external: the bundle is the plugin's own window entry, nothing more.
import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, "dist");

await mkdir(dist, { recursive: true });
await build({
  entryPoints: [join(root, "src/gui.tsx")],
  outfile: join(dist, "gui-experimental.cjs"),
  bundle: true,
  packages: "external",
  platform: "node",
  format: "cjs",
  target: "node22",
  sourcemap: false,
  logLevel: "warning",
});
