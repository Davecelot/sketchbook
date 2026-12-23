import { test } from "node:test";
import assert from "node:assert/strict";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Plugin } from "@opencode/plugin";
import { BASELINE_MANIFEST } from "../generated/baseline-manifest.js";
import { setupTools } from "../server/tools.js";
import { resetPreviewStore } from "../server/operations.js";
import { allowPermission, makeEngineProject, STUB_ENGINE_VERSION, TEST_SESSION_ID } from "./fixtures.js";

interface RegisteredTool {
  name: string;
  options: { namespace: string; codemode: boolean | { pinned?: boolean } };
  execute: (input: unknown, context: unknown) => Promise<{ content: string; metadata: Record<string, unknown> }>;
}

// Serves the real baseline manifest and echoes every other argv back as `data`.
const manifestProject = async () => {
  const dir = await makeEngineProject("sketchbook-plugin-tools-");
  const engine = join(dir, "node_modules/@usesketchbook/cli/harness");
  await writeFile(
    join(engine, "manifest.json"),
    JSON.stringify({ ...BASELINE_MANIFEST, engine: { ...BASELINE_MANIFEST.engine, version: STUB_ENGINE_VERSION } }),
  );
  await writeFile(
    join(engine, "cli.mjs"),
    `#!/usr/bin/env node
import { readFileSync } from "node:fs";
const [, , command, ...rest] = process.argv;
const data = command === "capabilities"
  ? JSON.parse(readFileSync(new URL("./manifest.json", import.meta.url), "utf8"))
  : rest;
process.stdout.write(JSON.stringify({ ok: true, command, changed: [], warnings: [], errors: [], next: null, data }));
`,
  );
  return dir;
};

interface RegisteredNamespaces {
  tools: Map<string, RegisteredTool>;
  namespaces: { name: string; description: string }[];
}

const registerTools = async (dir: string): Promise<RegisteredNamespaces> => {
  const tools = new Map<string, RegisteredTool>();
  const namespaces: { name: string; description: string }[] = [];
  const editor = {
    namespace: (namespace: { name: string; description: string }) => { namespaces.push(namespace); },
    add: (tool: RegisteredTool) => { tools.set(tool.name, tool); },
  };
  const ctx = {
    location: { directory: dir },
    permission: allowPermission(),
    tool: { transform: async (fn: (e: typeof editor) => void) => fn(editor) },
  } as unknown as Plugin.Context;
  await setupTools(ctx);
  return { tools, namespaces };
};

const context = () => ({
  sessionID: TEST_SESSION_ID,
  signal: new AbortController().signal,
  progress: async () => {},
});

test("a tokens preview tells the model its preview ID, and apply_preview accepts it", async () => {
  const dir = await manifestProject();
  resetPreviewStore();
  try {
    const { tools } = await registerTools(dir);
    const preview = await tools.get("tokens")!.execute(
      { subcommand: "set", args: ["radius.style", "round"] },
      context(),
    );
    const shown = JSON.parse(preview.content) as {
      preview: {
        id: string;
        fingerprint: string;
        status: string;
        apply: string;
      };
      plan: { data: string[]; next: string };
    };
    assert.deepEqual(shown.plan.data, ["set", "--dry-run", "--json", "--", "radius.style", "round"]);
    const expectedApply = `await tools.sketchbook.apply_preview({ operationID: "${shown.preview.id}" })`;
    assert.equal(shown.preview.apply, expectedApply);
    assert.equal(shown.plan.next, expectedApply, "the plan must not tell the model to write directly");
    assert.equal(shown.preview.id, (preview.metadata.preview as { id: string }).id);
    assert.match(shown.preview.fingerprint, /^[0-9a-f]{64}$/);

    const applied = await tools.get("apply_preview")!.execute({ operationID: shown.preview.id }, context());
    assert.equal(applied.metadata.ok, true);
    assert.deepEqual(JSON.parse(applied.content).data, ["set", "--json", "--", "radius.style", "round"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a read subcommand of tokens runs directly, without a preview", async () => {
  const dir = await manifestProject();
  try {
    const { tools } = await registerTools(dir);
    const result = await tools.get("tokens")!.execute({ subcommand: "diff" }, context());
    assert.equal(result.metadata.preview, undefined);
    assert.deepEqual(JSON.parse(result.content).data, ["diff", "--json"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("an explicit dryRun false applies a supported mutation directly", async () => {
  const dir = await manifestProject();
  try {
    const { tools } = await registerTools(dir);
    const result = await tools.get("tokens")!.execute(
      { subcommand: "set", args: ["radius.style", "round"], dryRun: false },
      context(),
    );
    assert.equal(result.metadata.preview, undefined, "an explicit apply is not stored as a preview");
    assert.deepEqual(JSON.parse(result.content).data, ["set", "--json", "--", "radius.style", "round"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("agents find the tools without being told: the namespace says when to use them, and the entry tools are pinned", async () => {
  const dir = await manifestProject();
  try {
    const { tools, namespaces } = await registerTools(dir);
    const [namespace] = namespaces;
    assert.equal(namespace!.name, "sketchbook");
    for (const word of ["design system", "radius", "color", "typography", "instead of editing", "apply_preview"]) {
      assert.ok(namespace!.description.includes(word), `namespace description mentions ${word}`);
    }
    const pinned = [...tools.values()]
      .filter((tool) => typeof tool.options.codemode === "object" && tool.options.codemode.pinned)
      .map((tool) => tool.name)
      .sort();
    assert.deepEqual(pinned, ["apply_preview", "tokens"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
