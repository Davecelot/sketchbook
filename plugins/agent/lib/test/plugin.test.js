import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { TOOL_NAMES, EXCLUDED_COMMANDS } from "../allowlist.js";
import { callTool, listTools, loadManifest } from "../tools.js";
import { SPAWN_OPTIONS } from "../core/runner.js";
import { resetPreviewStore } from "../core/preview.js";
import { resolveInside } from "../core/paths.js";
const pluginRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const repoRoot = join(pluginRoot, "..", "..");
async function stubProject() {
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
    await writeFile(join(dir, "node_modules", "@usesketchbook", "cli", "harness", "cli.mjs"), `#!/usr/bin/env node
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
`);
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
    }
    finally {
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
    }
    finally {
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
        const payload = JSON.parse(preview.content);
        assert.equal(payload.dryRun, true);
        await writeFile(join(dir, "plan.txt"), "plan-b\n");
        const stale = await callTool(dir, "sketchbook_add", { name: "button", confirm: payload.previewId });
        assert.equal(stale.isError, true);
        assert.match(stale.content, /stale|Unknown|changed/i);
        assert.equal(existsSync(join(dir, "applied.txt")), false);
        resetPreviewStore();
        const fresh = await callTool(dir, "sketchbook_add", { name: "button" });
        const freshPayload = JSON.parse(fresh.content);
        const applied = await callTool(dir, "sketchbook_add", { name: "button", confirm: freshPayload.previewId });
        assert.equal(applied.isError, undefined);
        assert.equal(await readFile(join(dir, "applied.txt"), "utf8"), "add");
        resetPreviewStore();
        await writeFile(join(dir, "brand.config.json"), "{}\n");
        const gen = await callTool(dir, "sketchbook_generate", {});
        const genPayload = JSON.parse(gen.content);
        assert.equal(genPayload.dryRun, true);
        await writeFile(join(dir, "brand.config.json"), "{ \"changed\": true }\n");
        const genStale = await callTool(dir, "sketchbook_generate", { confirm: genPayload.previewId });
        assert.equal(genStale.isError, true);
    }
    finally {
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
    }
    finally {
        await rm(dir, { recursive: true, force: true });
        await rm(outside, { recursive: true, force: true });
    }
});
test("CLI spawn uses shell false", () => {
    assert.equal(SPAWN_OPTIONS.shell, false);
    const runner = spawnSync(process.execPath, ["-e", "process.stdout.write('ok')"], { shell: false, encoding: "utf8" });
    assert.equal(runner.status, 0);
});
