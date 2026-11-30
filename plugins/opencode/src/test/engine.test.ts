import { test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { resolveEngine } from "../server/engine.js";
import { makeEngineProject, STUB_ENGINE_VERSION } from "./fixtures.js";

test("resolveEngine prefers a project-installed CLI", async () => {
  const dir = await makeEngineProject("sketchbook-plugin-engine-");
  try {
    const engine = resolveEngine(dir);
    assert.equal(engine.source, "project");
    assert.ok(engine.path.endsWith("harness/cli.mjs"));
    assert.equal(engine.version, STUB_ENGINE_VERSION);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("resolveEngine falls back to the bundled CLI outside a project", () => {
  const engine = resolveEngine("/nonexistent/path");
  assert.equal(engine.source, "bundled");
  assert.ok(engine.path.endsWith("harness/cli.mjs"));
  assert.ok(engine.version);
});
