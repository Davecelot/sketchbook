// Generates the catalog baseline used to register Sketchbook skills, slash
// commands and native subagents without executing the CLI or reading the
// shared catalog at runtime. Reads the same source the harness renders client
// projections from (`harness/templates/agent-catalog` plus
// `harness/templates/claude-catalog-metadata.json`) so there are no
// hand-duplicated copies. Run from the repository root:
//   npm run generate:catalog --workspace @usesketchbook/opencode-plugin
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const pluginRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const repoRoot = join(pluginRoot, "..", "..");
const catalogRoot = join(repoRoot, "harness", "templates", "agent-catalog");
const out = join(pluginRoot, "src", "generated", "catalog-baseline.ts");

const CURSOR_DIR = "commands";
const RULES_DIR = "rules";
const SETTINGS_DIR = "settings";
// These skills are workflow editors, not things the model should pick up on
// its own; the Claude projection adds the same flag in harness/lib/agent-render.mts.
const DISABLE_MODEL_INVOCATION = new Set(["forge-me-a-skill", "hammock"]);

const split = (text) => {
  const match = /^---\n([\s\S]*?)\n---\n\n?/.exec(text);
  return { header: match?.[1] ?? "", body: match ? text.slice(match[0].length) : text };
};

const parseFrontmatter = (text) => {
  const { header, body } = split(text);
  const fields = {};
  const lines = header.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const field = /^([a-z-]+):\s*(.*)$/.exec(lines[i]);
    if (!field) continue;
    const [, key, inline] = field;
    if (inline === ">" || inline === ">-" || inline === "|") {
      // Folded/literal block: keep reading while the lines are indented.
      const block = [];
      while (i + 1 < lines.length && /^(?:[ \t]|\s*$)/.test(lines[i + 1])) {
        i += 1;
        block.push(lines[i].trim());
      }
      fields[key] = block.filter(Boolean).join(" ");
    } else {
      fields[key] = inline.trim();
    }
  }
  return { fields, body };
};

const validate = {
  skillName: (name, where) => {
    if (!name) throw new Error(`Missing skill name in ${where}`);
    if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`Invalid skill name "${name}" in ${where}`);
  },
  description: (description, where) => {
    if (!description || !description.trim()) throw new Error(`Missing description in ${where}`);
  },
  briefName: (name, where) => {
    if (!name) throw new Error(`Missing agent brief name in ${where}`);
    if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`Invalid agent brief name "${name}" in ${where}`);
  },
  body: (body, where) => {
    if (!body || !body.trim()) throw new Error(`Empty content in ${where}`);
  },
};

async function collectSkills() {
  const entries = await readdir(catalogRoot, { withFileTypes: true });
  const skills = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === CURSOR_DIR || entry.name === RULES_DIR || entry.name === SETTINGS_DIR) continue;
    const skillFile = join(catalogRoot, entry.name, "SKILL.md");
    if (!existsSync(skillFile)) continue;
    const where = relative(repoRoot, skillFile);
    const { fields, body } = parseFrontmatter(await readFile(skillFile, "utf8"));
    const name = fields.name ?? entry.name;
    validate.skillName(name, where);
    validate.description(fields.description, where);
    validate.body(body, where);

    const agentsDir = join(catalogRoot, entry.name, "agents");
    const briefs = [];
    if (existsSync(agentsDir)) {
      for (const agent of await readdir(agentsDir, { withFileTypes: true })) {
        if (!agent.isFile() || !agent.name.endsWith(".md")) continue;
        const agentPath = join(agentsDir, agent.name);
        const agentWhere = relative(repoRoot, agentPath);
        const parsed = parseFrontmatter(await readFile(agentPath, "utf8"));
        validate.briefName(parsed.fields.name, agentWhere);
        validate.description(parsed.fields.description, agentWhere);
        validate.body(parsed.body, agentWhere);
        briefs.push({
          name: parsed.fields.name,
          description: parsed.fields.description,
          tools: parsed.fields.tools ?? "",
          content: parsed.body,
          source: relative(repoRoot, agentPath).replaceAll("\\", "/"),
        });
      }
    }

    skills.push({
      name,
      description: fields.description,
      autoinvoke: !DISABLE_MODEL_INVOCATION.has(name),
      content: body,
      source: relative(repoRoot, skillFile).replaceAll("\\", "/"),
      briefs,
    });
  }
  return skills.sort((a, b) => a.name.localeCompare(b.name));
}

async function collectCommands() {
  const commandsDir = join(catalogRoot, CURSOR_DIR);
  const commands = [];
  for (const entry of await readdir(commandsDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    const commandPath = join(commandsDir, entry.name);
    const where = relative(repoRoot, commandPath);
    const { fields, body } = parseFrontmatter(await readFile(commandPath, "utf8"));
    const name = entry.name.replace(/\.md$/, "");
    validate.description(fields.description, where);
    validate.body(body, where);
    commands.push({
      name,
      description: fields.description,
      argumentHint: fields["argument-hint"] ?? "",
      content: body,
      source: relative(repoRoot, commandPath).replaceAll("\\", "/"),
    });
  }
  return commands.sort((a, b) => a.name.localeCompare(b.name));
}

const catalog = {
  source: "harness/templates/agent-catalog",
  skills: await collectSkills(),
  commands: await collectCommands(),
};

const skillIds = new Set(catalog.skills.map((skill) => skill.name));
if (skillIds.size !== catalog.skills.length) throw new Error("Duplicate skill names in the catalog");
const commandIds = new Set(catalog.commands.map((command) => command.name));
if (commandIds.size !== catalog.commands.length) throw new Error("Duplicate command names in the catalog");
for (const skill of catalog.skills) {
  const briefIds = new Set(skill.briefs.map((brief) => brief.name));
  if (briefIds.size !== skill.briefs.length) throw new Error(`Duplicate agent briefs in skill ${skill.name}`);
}
if (catalog.skills.length === 0 || catalog.commands.length === 0) {
  throw new Error("Catalog baseline would be empty; refusing to write it");
}

const source = `// Generated from \`${catalog.source}\` by scripts/generate-catalog-baseline.mjs; do not edit by hand.
import type { CatalogBaseline } from "../shared/catalog.js";

export const CATALOG_BASELINE: CatalogBaseline = ${JSON.stringify(catalog, null, 2)};
`;

await mkdir(dirname(out), { recursive: true });
await writeFile(out, source);
console.log(`catalog baseline written to ${out} (${catalog.skills.length} skills, ${catalog.commands.length} commands)`);
