import { chmodSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

chmodSync(join(dirname(fileURLToPath(import.meta.url)), "..", "bin", "sketchbook-mcp.mjs"), 0o755);
