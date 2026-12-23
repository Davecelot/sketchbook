import { test } from "node:test";
import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { TOOL_NAMES, EXCLUDED_COMMANDS } from "../allowlist.js";
import { callTool, listTools, loadManifest, SOURCE_ROOTS } from "../tools.js";
import { SPAWN_OPTIONS, buildArgv } from "../core/runner.js";
import { resetPreviewStore } from "../core/preview.js";
import { resolveInside } from "../core/paths.js";
import { MCP_MAX_BYTES, workspaceRoot } from "../mcp.js";

const pluginRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const repoRoot = join(pluginRoot, "..", "..");

async function stubProject(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "sketchbook-agent-"));
  await mkdir(join(dir, "node_modules", "@usesketchbook", "cli", "harness"), { recursive: true });
  await writeFile(join(dir, "package.json"), JSON.stringify({ name: "stub", version: "0.0.0", dependencies: { "@usesketchbook/cli": "^0.15.0" } }));
  await writeFile(join(dir, "node_modules", "@usesketchbook", "cli", "package.json"), JSON.stringify({ name: "@usesketchbook/cli", version: "0.15.0", private: true }));
  const manifest = {
    protocolVersion: "1.0.0",
    envelopeVersion: 1,
    engine: { name: "@usesketchbook/cli", version: "0.15.0" },
    groups: { project: "Project", components: "Components", tokens: "Tokens", quality: "Quality", meta: "Help" },
    commands: [
      { name: "capabilities", group: "meta", summary: "Capabilities", usage: "sketchbook capabilities", args: [], options: {}, examples: [], mutates: false },
      { name: "status", group: "project", summary: "Status", usage: "sketchbook status", args: [], options: {}, examples: [], mutates: false },
      { name: "doctor", group: "project", summary: "Doctor", usage: "sketchbook doctor", args: [], options: {}, examples: [], mutates: false },
      { name: "check", group: "quality", summary: "Check", usage: "sketchbook check", args: [], options: { only: { type: "string", description: "Check IDs" }, fix: { type: "boolean", description: "Fix" } }, examples: [], mutates: false },
      { name: "list", group: "components", summary: "List", usage: "sketchbook list", args: [], options: { installed: { type: "boolean", description: "Installed" } }, examples: [], mutates: false },
      { name: "measure", group: "quality", summary: "Measure", usage: "sketchbook measure", args: [{ name: "target", required: true, description: "Target" }], options: { shots: { type: "string", description: "Shots" }, propose: { type: "boolean", description: "Propose" } }, examples: [], mutates: true, dryRun: true },
      { name: "audit-css", group: "tokens", summary: "Audit CSS", usage: "sketchbook audit-css", args: [{ name: "paths", required: true, variadic: true, description: "Paths" }], options: {}, examples: [], mutates: true, dryRun: true },
      { name: "audit-page", group: "quality", summary: "Audit page", usage: "sketchbook audit-page", args: [{ name: "file", required: true, description: "File" }], options: {}, examples: [], mutates: false },
      { name: "generate", group: "project", summary: "Generate", usage: "sketchbook generate", args: [], options: {}, examples: [], mutates: true },
      { name: "add", group: "components", summary: "Add", usage: "sketchbook add", args: [{ name: "Component Name", required: true, variadic: true, description: "Name" }], options: { blank: { type: "boolean", description: "Blank" } }, examples: [], mutates: true, dryRun: true },
    ],
  };
  await writeFile(
    join(dir, "node_modules", "@usesketchbook", "cli", "harness", "cli.mjs"),
    `#!/usr/bin/env node
import { writeFileSync } from "node:fs";
const [, , command, ...rest] = process.argv;
if (command === "capabilities") {
  process.stdout.write(JSON.stringify({ ok: true, command, changed: [], warnings: [], errors: [], next: null, data: ${JSON.stringify(manifest)} }));
  process.exit(0);
}
if (!rest.includes("--dry-run") && (command === "add" || command === "generate")) {
  writeFileSync("applied.txt", command);
}
let plan = "";
try { plan = (await import("node:fs")).readFileSync("plan.txt", "utf8"); } catch {}
process.stdout.write(JSON.stringify({ ok: true, command, changed: rest, warnings: [], errors: [], next: null, data: { rest, plan } }));
`,
  );
  return dir;
}

test("manifests use relative paths and CURSOR_PLUGIN_ROOT", async () => {
  const result = spawnSync(process.execPath, [join(pluginRoot, "scripts", "validate-manifests.mjs")], {
    cwd: repoRoot,
    encoding: "utf8",
    shell: false,
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test("MCP surface is exactly the nine allowlisted tools", async () => {
  const dir = await stubProject();
  try {
    const manifest = await loadManifest(dir);
    const tools = listTools(manifest).map((tool) => tool.name);
    assert.deepEqual(tools, [...TOOL_NAMES]);
    assert.equal(tools.length, 9);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("excluded commands are rejected", async () => {
  const dir = await stubProject();
  try {
    for (const command of [...EXCLUDED_COMMANDS, "sketchbook_approve", "sketchbook_remove", "sketchbook_upgrade"]) {
      const result = await callTool(dir, command.startsWith("sketchbook_") ? command : `sketchbook_${command}`, {});
      assert.equal(result.isError, true);
      assert.match(result.content, /allowlist|excluded/);
    }
    const shell = await callTool(dir, "sketchbook_status", { command: "rm -rf /" });
    assert.equal(shell.isError, true);
    assert.match(shell.content, /does not allow option command/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("write tools require dry-run preview and reject stale confirm", async () => {
  resetPreviewStore();
  const dir = await stubProject();
  try {
    await writeFile(join(dir, "plan.txt"), "plan-a\n");
    const preview = await callTool(dir, "sketchbook_add", { name: "button" });
    assert.equal(preview.isError, undefined);
    const payload = JSON.parse(preview.content) as { previewId: string; dryRun: boolean };
    assert.equal(payload.dryRun, true);
    await writeFile(join(dir, "plan.txt"), "plan-b\n");
    const stale = await callTool(dir, "sketchbook_add", { name: "button", confirm: payload.previewId });
    assert.equal(stale.isError, true);
    assert.match(stale.content, /stale|Unknown|changed/i);
    assert.equal(existsSync(join(dir, "applied.txt")), false);

    resetPreviewStore();
    const fresh = await callTool(dir, "sketchbook_add", { name: "button" });
    const freshPayload = JSON.parse(fresh.content) as { previewId: string };
    const applied = await callTool(dir, "sketchbook_add", { name: "button", confirm: freshPayload.previewId });
    assert.equal(applied.isError, undefined);
    assert.equal(await readFile(join(dir, "applied.txt"), "utf8"), "add");

    resetPreviewStore();
    await writeFile(join(dir, "brand.config.json"), "{}\n");
    const gen = await callTool(dir, "sketchbook_generate", {});
    const genPayload = JSON.parse(gen.content) as { previewId: string; dryRun: boolean };
    assert.equal(genPayload.dryRun, true);
    await writeFile(join(dir, "brand.config.json"), "{ \"changed\": true }\n");
    const genStale = await callTool(dir, "sketchbook_generate", { confirm: genPayload.previewId });
    assert.equal(genStale.isError, true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("path traversal and symlink escapes are blocked", async () => {
  const dir = await stubProject();
  const outside = await mkdtemp(join(tmpdir(), "sketchbook-outside-"));
  try {
    await writeFile(join(outside, "secret.html"), "<html></html>");
    assert.throws(() => resolveInside(dir, "../secret.html"));
    await symlink(outside, join(dir, "escape"));
    assert.throws(() => resolveInside(dir, "escape/secret.html"));
    const traversal = await callTool(dir, "sketchbook_audit_page", { file: "../secret.html" });
    assert.equal(traversal.isError, true);
    assert.match(traversal.content, /escapes the workspace/);
    const symlinkEscape = await callTool(dir, "sketchbook_audit_page", { file: "escape/secret.html" });
    assert.equal(symlinkEscape.isError, true);
    assert.match(symlinkEscape.content, /escapes the workspace/);
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test("CLI spawn uses shell false", () => {
  assert.equal(SPAWN_OPTIONS.shell, false);
  const runner = spawnSync(process.execPath, ["-e", "process.stdout.write('ok')"], { shell: false, encoding: "utf8" });
  assert.equal(runner.status, 0);
});

test("MCP stdio uses NDJSON, rejects malformed JSON, and caps oversized input", async () => {
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import { start } from ${JSON.stringify(join(pluginRoot, "lib", "mcp.js"))};
    await start();
  `], {
    input: '{"jsonrpc":"2.0","id":1,"method":"ping"}\nnot-json\n',
    encoding: "utf8",
    shell: false,
    timeout: 5000,
  });
  const lines = child.stdout.trim().split("\n").filter(Boolean).map((line) => JSON.parse(line) as { result?: unknown; error?: { code: number } });
  assert.equal(typeof lines[0]?.result, "object");
  assert.equal(lines[1]?.error?.code, -32700);
  assert.equal(child.stdout.includes("Content-Length"), false);

  const oversized = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import { start } from ${JSON.stringify(join(pluginRoot, "lib", "mcp.js"))};
    await start();
  `], {
    input: `${"x".repeat(MCP_MAX_BYTES + 1)}\n`,
    encoding: "utf8",
    shell: false,
    timeout: 5000,
  });
  const oversizedLine = JSON.parse(oversized.stdout.trim().split("\n")[0] ?? "{}") as { error?: { code: number } };
  assert.equal(oversizedLine.error?.code, -32700);
});

test("workspace root prefers SKETCHBOOK_ROOT then CURSOR_PROJECT_DIR", () => {
  const previousSketchbook = process.env.SKETCHBOOK_ROOT;
  const previousCursor = process.env.CURSOR_PROJECT_DIR;
  try {
    delete process.env.SKETCHBOOK_ROOT;
    process.env.CURSOR_PROJECT_DIR = "/tmp/cursor-project";
    assert.equal(workspaceRoot(), "/tmp/cursor-project");
    process.env.SKETCHBOOK_ROOT = "/tmp/sketchbook-root";
    assert.equal(workspaceRoot(), "/tmp/sketchbook-root");
  } finally {
    if (previousSketchbook === undefined) delete process.env.SKETCHBOOK_ROOT;
    else process.env.SKETCHBOOK_ROOT = previousSketchbook;
    if (previousCursor === undefined) delete process.env.CURSOR_PROJECT_DIR;
    else process.env.CURSOR_PROJECT_DIR = previousCursor;
  }
});

test("add confirm rejects identity mismatch and concurrent double-apply", async () => {
  resetPreviewStore();
  const dir = await stubProject();
  try {
    await writeFile(join(dir, "plan.txt"), "plan-a\n");
    const preview = await callTool(dir, "sketchbook_add", { name: "button" });
    const payload = JSON.parse(preview.content) as { previewId: string };
    const mismatch = await callTool(dir, "sketchbook_add", { name: "card", confirm: payload.previewId });
    assert.equal(mismatch.isError, true);
    assert.match(mismatch.content, /does not match|stale/i);
    assert.equal(existsSync(join(dir, "applied.txt")), false);

    resetPreviewStore();
    const fresh = await callTool(dir, "sketchbook_add", { name: "button" });
    const freshPayload = JSON.parse(fresh.content) as { previewId: string };
    const first = callTool(dir, "sketchbook_add", { name: "button", confirm: freshPayload.previewId });
    const second = callTool(dir, "sketchbook_add", { name: "button", confirm: freshPayload.previewId });
    const results = await Promise.all([first, second]);
    const applied = results.filter((result) => result.isError !== true);
    const rejected = results.filter((result) => result.isError === true);
    assert.equal(applied.length, 1);
    assert.equal(rejected.length, 1);
    assert.match(rejected[0]?.content ?? "", /applying|applied|stale/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("generate fingerprint stops on cyclic directory symlinks", async () => {
  resetPreviewStore();
  const dir = await stubProject();
  try {
    await mkdir(join(dir, "brands", "a"), { recursive: true });
    await mkdir(join(dir, "brands", "b"), { recursive: true });
    await writeFile(join(dir, "brands", "a", "ocean.brand.json"), "{}\n");
    await symlink(join(dir, "brands", "b"), join(dir, "brands", "a", "to-b"));
    await symlink(join(dir, "brands", "a"), join(dir, "brands", "b", "to-a"));
    const preview = await callTool(dir, "sketchbook_generate", {});
    assert.equal(preview.isError, undefined);
    const payload = JSON.parse(preview.content) as { previewId: string; dryRun: boolean };
    assert.equal(payload.dryRun, true);
    assert.equal(typeof payload.previewId, "string");
    const applied = await callTool(dir, "sketchbook_generate", { confirm: payload.previewId });
    assert.equal(applied.isError, undefined);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("adding or removing a file symlink alias invalidates a generate preview", async () => {
  resetPreviewStore();
  const dir = await stubProject();
  try {
    await mkdir(join(dir, "brands"), { recursive: true });
    await writeFile(join(dir, "brands", "ocean.brand.json"), "{}\n");
    const preview = await callTool(dir, "sketchbook_generate", {});
    const payload = JSON.parse(preview.content) as { previewId: string };
    await symlink(join(dir, "brands", "ocean.brand.json"), join(dir, "brands", "zz-alias.brand.json"));
    const added = await callTool(dir, "sketchbook_generate", { confirm: payload.previewId });
    assert.equal(added.isError, true);
    assert.match(added.content, /stale|changed/i);

    resetPreviewStore();
    const withAlias = await callTool(dir, "sketchbook_generate", {});
    const aliasPayload = JSON.parse(withAlias.content) as { previewId: string };
    await rm(join(dir, "brands", "zz-alias.brand.json"));
    const removed = await callTool(dir, "sketchbook_generate", { confirm: aliasPayload.previewId });
    assert.equal(removed.isError, true);
    assert.match(removed.content, /stale|changed/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("validate-manifests accepts the shipped cursor mcpServers path", () => {
  const result = spawnSync(process.execPath, [join(pluginRoot, "scripts", "validate-manifests.mjs")], {
    cwd: repoRoot,
    encoding: "utf8",
    shell: false,
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const cursor = JSON.parse(readFileSync(join(pluginRoot, ".cursor-plugin", "plugin.json"), "utf8")) as {
    mcpServers?: string;
  };
  assert.equal(cursor.mcpServers, "mcp.json");
});

test("validate-manifests rejects a non-mcp.json value or a symlink escaping pluginRoot", async () => {
  const scratch = await mkdtemp(join(tmpdir(), "sketchbook-manifests-"));
  const copyRoot = join(scratch, "plugins", "agent");
  try {
    await mkdir(join(scratch, ".cursor-plugin"), { recursive: true });
    await cp(join(repoRoot, ".cursor-plugin", "marketplace.json"), join(scratch, ".cursor-plugin", "marketplace.json"));
    await mkdir(join(copyRoot, ".cursor-plugin"), { recursive: true });
    await mkdir(join(copyRoot, "hooks"), { recursive: true });
    await mkdir(join(copyRoot, "scripts"), { recursive: true });
    await cp(join(pluginRoot, "plugin.json"), join(copyRoot, "plugin.json"));
    await cp(join(pluginRoot, "mcp.json"), join(copyRoot, "mcp.json"));
    await cp(join(pluginRoot, ".cursor-plugin", "plugin.json"), join(copyRoot, ".cursor-plugin", "plugin.json"));
    await cp(join(pluginRoot, "hooks", "hooks.json"), join(copyRoot, "hooks", "hooks.json"));
    await cp(join(pluginRoot, "scripts", "validate-manifests.mjs"), join(copyRoot, "scripts", "validate-manifests.mjs"));

    const cursorPath = join(copyRoot, ".cursor-plugin", "plugin.json");
    const cursor = JSON.parse(await readFile(cursorPath, "utf8")) as Record<string, unknown>;
    cursor.mcpServers = "other.json";
    await writeFile(cursorPath, `${JSON.stringify(cursor, null, 2)}\n`);
    const renamed = spawnSync(process.execPath, [join(copyRoot, "scripts", "validate-manifests.mjs")], {
      cwd: scratch,
      encoding: "utf8",
      shell: false,
    });
    assert.notEqual(renamed.status, 0);

    cursor.mcpServers = "mcp.json";
    await writeFile(cursorPath, `${JSON.stringify(cursor, null, 2)}\n`);
    const outside = join(scratch, "outside-mcp.json");
    await writeFile(outside, await readFile(join(copyRoot, "mcp.json"), "utf8"));
    await rm(join(copyRoot, "mcp.json"));
    await symlink(outside, join(copyRoot, "mcp.json"));
    const escaped = spawnSync(process.execPath, [join(copyRoot, "scripts", "validate-manifests.mjs")], {
      cwd: scratch,
      encoding: "utf8",
      shell: false,
    });
    assert.notEqual(escaped.status, 0);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
});

test("generate fingerprint covers expanded sources and skips escaped symlinks", async () => {
  resetPreviewStore();
  const dir = await stubProject();
  const outside = await mkdtemp(join(tmpdir(), "sketchbook-outside-"));
  try {
    assert.ok(SOURCE_ROOTS.includes("brands"));
    assert.ok(SOURCE_ROOTS.includes("spec/registry.json"));
    assert.ok(SOURCE_ROOTS.includes("spec/tokens/foundation"));
    await mkdir(join(dir, "brands"), { recursive: true });
    await writeFile(join(dir, "brands", "ocean.brand.json"), "{}\n");
    await writeFile(join(outside, "secret.json"), "{\"leak\":true}\n");
    await symlink(join(outside, "secret.json"), join(dir, "brands", "escape.json"));
    const preview = await callTool(dir, "sketchbook_generate", {});
    assert.equal(preview.isError, undefined);
    const payload = JSON.parse(preview.content) as { previewId: string };
    await writeFile(join(dir, "brands", "ocean.brand.json"), "{ \"changed\": true }\n");
    const stale = await callTool(dir, "sketchbook_generate", { confirm: payload.previewId });
    assert.equal(stale.isError, true);
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test("leading-dash positionals are rejected and argv uses a -- delimiter", async () => {
  const dir = await stubProject();
  try {
    const rejected = await callTool(dir, "sketchbook_add", { name: "--yes" });
    assert.equal(rejected.isError, true);
    assert.match(rejected.content, /rejects positional/);
    assert.deepEqual(
      buildArgv("add", undefined, ["button"], {}, true),
      ["add", "--dry-run", "--json", "--", "button"],
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("hooks resolve relative paths, follow project root, and reject malformed stdin", () => {
  const dir = spawnSync(process.execPath, ["-e", "process.stdout.write('ok')"], { encoding: "utf8" });
  assert.equal(dir.status, 0);
  const generated = join(pluginRoot, "hooks", "guard-generated.mjs");
  const decisions = join(pluginRoot, "hooks", "guard-decisions.mjs");
  const project = repoRoot;
  const blocked = spawnSync(process.execPath, [generated], {
    cwd: tmpdir(),
    env: { ...process.env, CURSOR_PROJECT_DIR: project },
    input: JSON.stringify({ tool_input: { file_path: "generated/css/tokens.css" } }),
    encoding: "utf8",
    shell: false,
  });
  assert.equal(blocked.status, 2);
  const malformed = spawnSync(process.execPath, [generated], {
    cwd: tmpdir(),
    env: { ...process.env, CURSOR_PROJECT_DIR: project },
    input: "{",
    encoding: "utf8",
    shell: false,
  });
  assert.equal(malformed.status, 2);
  const relativeOk = spawnSync(process.execPath, [decisions], {
    cwd: tmpdir(),
    env: { ...process.env, CURSOR_PROJECT_DIR: project },
    input: JSON.stringify({ tool_input: { file_path: "README.md", content: "x" } }),
    encoding: "utf8",
    shell: false,
  });
  assert.equal(relativeOk.status, 0);
});

test("hooks canonicalize a symlink that targets a protected output", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sketchbook-hook-"));
  try {
    await mkdir(join(dir, "generated", "css"), { recursive: true });
    await writeFile(join(dir, "generated", "css", "tokens.css"), "/* generated */\n");
    await symlink(join(dir, "generated", "css", "tokens.css"), join(dir, "alias.css"));
    const blocked = spawnSync(process.execPath, [join(pluginRoot, "hooks", "guard-generated.mjs")], {
      cwd: tmpdir(),
      env: { ...process.env, CURSOR_PROJECT_DIR: dir },
      input: JSON.stringify({ tool_input: { file_path: "alias.css" } }),
      encoding: "utf8",
      shell: false,
    });
    assert.equal(blocked.status, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("hooks block protected paths when the project root is a symlink", async () => {
  const real = await mkdtemp(join(tmpdir(), "sketchbook-hook-real-"));
  const linkParent = await mkdtemp(join(tmpdir(), "sketchbook-hook-link-"));
  const link = join(linkParent, "project");
  try {
    await mkdir(join(real, "generated", "css"), { recursive: true });
    await mkdir(join(real, "spec", "decisions"), { recursive: true });
    await writeFile(join(real, "generated", "css", "tokens.css"), "/* generated */\n");
    await writeFile(join(real, "spec", "decisions", "decisions.md"), [
      "# Decisions",
      "",
      "### SB-0001 · 2026-01-01 · Example",
      "**Status:** accepted",
      "**Decision:** Keep this settled entry.",
      "",
    ].join("\n"));
    await symlink(real, link);
    const generated = spawnSync(process.execPath, [join(pluginRoot, "hooks", "guard-generated.mjs")], {
      cwd: tmpdir(),
      env: { ...process.env, CURSOR_PROJECT_DIR: link },
      input: JSON.stringify({ tool_input: { file_path: "generated/css/tokens.css" } }),
      encoding: "utf8",
      shell: false,
    });
    assert.equal(generated.status, 2);
    const decisions = spawnSync(process.execPath, [join(pluginRoot, "hooks", "guard-decisions.mjs")], {
      cwd: tmpdir(),
      env: { ...process.env, CURSOR_PROJECT_DIR: link },
      input: JSON.stringify({
        tool_input: {
          file_path: "spec/decisions/decisions.md",
          old_string: "**Decision:** Keep this settled entry.",
          new_string: "**Decision:** Rewrite SB-0001.",
        },
      }),
      encoding: "utf8",
      shell: false,
    });
    assert.equal(decisions.status, 2);
  } finally {
    await rm(linkParent, { recursive: true, force: true });
    await rm(real, { recursive: true, force: true });
  }
});

test("hooks reject bare null JSON stdin", () => {
  for (const script of ["guard-generated.mjs", "guard-decisions.mjs"]) {
    const result = spawnSync(process.execPath, [join(pluginRoot, "hooks", script)], {
      cwd: tmpdir(),
      env: { ...process.env, CURSOR_PROJECT_DIR: repoRoot },
      input: "null",
      encoding: "utf8",
      shell: false,
    });
    assert.equal(result.status, 2);
  }
});

test("MCP returns Invalid Request for bare null and still answers ping", () => {
  const child = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import { start } from ${JSON.stringify(join(pluginRoot, "lib", "mcp.js"))};
    await start();
  `], {
    input: 'null\n{"jsonrpc":"2.0","id":2,"method":"ping"}\n',
    encoding: "utf8",
    shell: false,
    timeout: 5000,
  });
  const lines = child.stdout.trim().split("\n").filter(Boolean).map((line) => JSON.parse(line) as { id?: number; result?: unknown; error?: { code: number } });
  assert.equal(lines[0]?.error?.code, -32600);
  assert.equal(lines[1]?.id, 2);
  assert.equal(typeof lines[1]?.result, "object");
});

test("hook commands quote plugin script paths", () => {
  const hooks = JSON.parse(readFileSync(join(pluginRoot, "hooks", "hooks.json"), "utf8")) as {
    hooks: { preToolUse: { command: string }[] };
  };
  assert.equal(hooks.hooks.preToolUse[0]?.command, 'node "${CURSOR_PLUGIN_ROOT}/hooks/guard-generated.mjs"');
  assert.equal(hooks.hooks.preToolUse[1]?.command, 'node "${CURSOR_PLUGIN_ROOT}/hooks/guard-decisions.mjs"');
});

test("read tool schemas hide blocked write options", async () => {
  const dir = await stubProject();
  try {
    const manifest = await loadManifest(dir);
    const tools = listTools(manifest);
    const check = tools.find((tool) => tool.name === "sketchbook_check");
    const measure = tools.find((tool) => tool.name === "sketchbook_measure");
    assert.equal("fix" in ((check?.inputSchema as { properties?: Record<string, unknown> }).properties ?? {}), false);
    assert.equal("shots" in ((measure?.inputSchema as { properties?: Record<string, unknown> }).properties ?? {}), false);
    assert.equal("propose" in ((measure?.inputSchema as { properties?: Record<string, unknown> }).properties ?? {}), false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("synced rules each have a single YAML frontmatter block", () => {
  const rulesDir = join(pluginRoot, "rules");
  for (const file of readdirSync(rulesDir)) {
    const text = readFileSync(join(rulesDir, file), "utf8");
    const matches = text.match(/^---$/gm) ?? [];
    assert.equal(matches.length, 2, `${file} should contain one frontmatter block`);
  }
});
