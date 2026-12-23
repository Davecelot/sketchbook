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

const splitFrontmatter = (text) => {
  const match = /^---\n([\s\S]*?)\n---\n\n?/.exec(text);
  return { header: match?.[1] ?? "", body: match ? text.slice(match[0].length) : text };
};

const pathGlobs = (header) => {
  const lines = header.split("\n");
  const globs = [];
  let inPaths = false;
  for (const line of lines) {
    if (/^paths:\s*$/.test(line)) {
      inPaths = true;
      continue;
    }
    if (inPaths) {
      const item = /^\s+-\s+"?([^"]+)"?\s*$/.exec(line);
      if (item) {
        globs.push(item[1]);
        continue;
      }
      if (/^\S/.test(line)) inPaths = false;
    }
  }
  return globs;
};

for (const file of readdirSync(join(catalog, "rules"))) {
  if (!file.endsWith(".md")) continue;
  const raw = readFileSync(join(catalog, "rules", file), "utf8");
  const { header, body } = splitFrontmatter(raw);
  const title = /^# Rule: (.+)$/m.exec(body)?.[1] ?? file.replace(/\.md$/, "");
  const globs = pathGlobs(header);
  const alwaysApply = globs.length === 0;
  const frontmatter = [
    "---",
    `description: ${title}`,
    `alwaysApply: ${alwaysApply}`,
    ...(globs.length ? ["globs:", ...globs.map((glob) => `  - "${glob}"`)] : []),
    "---",
  ].join("\n");
  writeFileSync(join(rulesOut, file.replace(/\.md$/, ".mdc")), `${frontmatter}\n\n${body}`);
}
