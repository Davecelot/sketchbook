import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const pluginRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(pluginRoot, "..", "..");
const catalog = join(repoRoot, "harness", "templates", "agent-catalog");
const skillsOut = join(pluginRoot, "skills");
const rulesOut = join(pluginRoot, "rules");

rmSync(skillsOut, { recursive: true, force: true });
rmSync(rulesOut, { recursive: true, force: true });
mkdirSync(skillsOut, { recursive: true });
mkdirSync(rulesOut, { recursive: true });

for (const entry of readdirSync(catalog, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  if (entry.name === "rules" || entry.name === "commands") continue;
  cpSync(join(catalog, entry.name), join(skillsOut, entry.name), { recursive: true });
}

for (const file of readdirSync(join(catalog, "rules"))) {
  if (!file.endsWith(".md")) continue;
  const body = readFileSync(join(catalog, "rules", file), "utf8");
  const title = /^# Rule: (.+)$/m.exec(body)?.[1] ?? file.replace(/\.md$/, "");
  const alwaysApply = !body.includes("paths:");
  const rendered = `---\ndescription: ${title}\nalwaysApply: ${alwaysApply}\n---\n\n${body}`;
  writeFileSync(join(rulesOut, file.replace(/\.md$/, ".mdc")), rendered);
}
