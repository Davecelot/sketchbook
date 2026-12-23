import { readFileSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const pluginRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(pluginRoot, "..", "..");

const files = [
  join(pluginRoot, "plugin.json"),
  join(pluginRoot, ".cursor-plugin", "plugin.json"),
  join(pluginRoot, "mcp.json"),
  join(pluginRoot, "hooks", "hooks.json"),
  join(repoRoot, ".cursor-plugin", "marketplace.json"),
];

const walk = (value, path, issues) => {
  if (typeof value === "string") {
    if (value.includes("..") || value.startsWith("/") || /^[A-Za-z]:[\\/]/.test(value)) {
      issues.push(`${path}: ${value}`);
    }
    if (value.includes("${PLUGIN_ROOT}") || value.includes("${PLUGIN_DATA}")) {
      issues.push(`${path}: forbidden plugin variable ${value}`);
    }
    if (/\$\{[A-Z0-9_]+\}/.test(value) && !value.includes("${CURSOR_PLUGIN_ROOT}")) {
      issues.push(`${path}: unexpected variable ${value}`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, `${path}[${index}]`, issues));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) walk(item, `${path}.${key}`, issues);
  }
};

const issues = [];
for (const file of files) {
  const json = JSON.parse(readFileSync(file, "utf8"));
  walk(json, file, issues);
}

const mcp = JSON.parse(readFileSync(join(pluginRoot, "mcp.json"), "utf8"));
const server = mcp.mcpServers?.sketchbook;
if (!server) issues.push("mcp.json missing sketchbook server");
const blob = JSON.stringify(mcp);
if (!blob.includes("${CURSOR_PLUGIN_ROOT}")) issues.push("mcp.json must use ${CURSOR_PLUGIN_ROOT}");
if (!blob.includes("bin/sketchbook-mcp.mjs") && !blob.includes("sketchbook-mcp.mjs")) {
  issues.push("mcp.json must launch bin/sketchbook-mcp.mjs");
}

const agent = JSON.parse(readFileSync(join(pluginRoot, "plugin.json"), "utf8"));
if (agent.$schema !== "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json") {
  issues.push("plugin.json $schema mismatch");
}
if (agent.name !== "sketchbook") issues.push("plugin.json name must be sketchbook");

const cursor = JSON.parse(readFileSync(join(pluginRoot, ".cursor-plugin", "plugin.json"), "utf8"));
if (cursor.name !== "sketchbook") issues.push(".cursor-plugin/plugin.json name must be sketchbook");
for (const key of ["skills", "rules", "commands", "hooks", "mcpServers", "logo"]) {
  if (!(key in cursor)) issues.push(`cursor manifest missing ${key}`);
}
if (cursor.mcpServers !== "mcp.json") {
  issues.push('.cursor-plugin/plugin.json mcpServers must be "mcp.json"');
} else {
  const mcpPath = join(pluginRoot, cursor.mcpServers);
  try {
    const realPlugin = realpathSync(pluginRoot);
    const realMcp = realpathSync(mcpPath);
    const rel = relative(realPlugin, realMcp);
    if (rel.startsWith("..") || isAbsolute(rel)) {
      issues.push(".cursor-plugin/plugin.json mcpServers escapes the plugin root");
    } else {
      const cursorMcp = JSON.parse(readFileSync(realMcp, "utf8"));
      walk(cursorMcp, realMcp, issues);
      const cursorServer = cursorMcp.mcpServers?.sketchbook;
      if (!cursorServer) issues.push(`${cursor.mcpServers} missing sketchbook server`);
      if (cursorServer && cursorServer.command !== "node") {
        issues.push(`${cursor.mcpServers} sketchbook server must launch node`);
      }
      const cursorBlob = JSON.stringify(cursorMcp);
      if (!cursorBlob.includes("${CURSOR_PLUGIN_ROOT}")) {
        issues.push(`${cursor.mcpServers} must use \${CURSOR_PLUGIN_ROOT}`);
      }
      if (!cursorBlob.includes("bin/sketchbook-mcp.mjs")) {
        issues.push(`${cursor.mcpServers} must launch bin/sketchbook-mcp.mjs`);
      }
    }
  } catch {
    issues.push(`.cursor-plugin/plugin.json mcpServers is not readable JSON: ${cursor.mcpServers}`);
  }
}

const marketplace = JSON.parse(readFileSync(join(repoRoot, ".cursor-plugin", "marketplace.json"), "utf8"));
const source = marketplace.plugins?.[0]?.source;
if (source !== "./plugins/agent" && source !== "plugins/agent") {
  issues.push(`marketplace source must be ./plugins/agent, got ${source}`);
}

if (issues.length) {
  process.stderr.write(`${issues.join("\n")}\n`);
  process.exit(1);
}
process.stdout.write("manifests ok\n");
