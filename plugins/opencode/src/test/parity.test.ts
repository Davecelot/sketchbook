import { test } from "node:test";
import assert from "node:assert/strict";
import { BASELINE_MANIFEST } from "../generated/baseline-manifest.js";
import { commandInputSchema } from "../server/schema.js";
import type { ManifestCommand } from "../shared/manifest.js";

const toolable = (command: ManifestCommand): boolean =>
  command.name !== "capabilities" && !command.interactiveOnly;

test("the bundled manifest has one stable tool per public command", () => {
  const names = new Set<string>();
  for (const command of BASELINE_MANIFEST.commands) {
    const name = command.name.replace(/\//g, "_");
    assert.equal(names.has(name), false, `${name} is registered twice`);
    names.add(name);
    assert.match(name, /^[A-Za-z0-9_-]+$/, `${name} is not a stable tool name`);
  }
  assert.ok(names.has("status"));
  assert.ok(names.has("add"));
  assert.ok(names.has("tokens"));
});

test("every toolable command gets a schema that names its args and options", () => {
  for (const command of BASELINE_MANIFEST.commands.filter(toolable)) {
    const schema = commandInputSchema(command);
    const properties = (schema.properties ?? {}) as Record<string, unknown>;
    for (const arg of command.args) {
      if (arg.name === "subcommand" && command.subcommands?.length) continue;
      assert.ok(arg.name in properties, `${command.name} omits arg ${arg.name}`);
    }
    for (const option of Object.keys(command.options)) {
      assert.ok(option in properties, `${command.name} omits option ${option}`);
    }
    if (command.dryRun) assert.ok("dryRun" in properties, `${command.name} omits dryRun`);
    else assert.equal("dryRun" in properties, false, `${command.name} exposes unsupported dryRun`);
  }
});

test("nested commands expose their subcommands as an enum", () => {
  const tokens = BASELINE_MANIFEST.commands.find((command) => command.name === "tokens");
  assert.ok(tokens?.subcommands?.length);
  const schema = commandInputSchema(tokens);
  const subcommand = ((schema.properties ?? {}) as Record<string, { enum?: string[] }>).subcommand;
  assert.deepEqual(subcommand?.enum, tokens.subcommands.map((s) => s.name));
});

test("interactive-only workflows stay out of the agent toolset", () => {
  const interactive = BASELINE_MANIFEST.commands.filter((command) => command.interactiveOnly);
  assert.ok(interactive.length > 0);
  assert.ok(interactive.every((command) => !toolable(command)));
});

test("mutation commands with dry-run support can be previewed and applied", () => {
  const previewable = BASELINE_MANIFEST.commands.filter(
    (command) => command.mutates && command.dryRun && !command.interactiveOnly,
  );
  assert.ok(previewable.length > 0);
  for (const command of previewable) {
    const schema = commandInputSchema(command);
    assert.ok("dryRun" in ((schema.properties ?? {}) as Record<string, unknown>));
    assert.ok(command.risk && command.risk !== "read", `${command.name} has no mutation risk`);
  }
});
