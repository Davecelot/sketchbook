import { test } from "node:test";
import assert from "node:assert/strict";
import { commandInputSchema } from "../server/schema.js";
import type { ManifestCommand } from "../shared/manifest.js";

const command = (overrides: Partial<ManifestCommand>): ManifestCommand => ({
  name: "test",
  group: "meta",
  summary: "A test command.",
  usage: "sketchbook test",
  args: [],
  options: {},
  examples: [],
  mutates: false,
  ...overrides,
});

const props = (schema: ReturnType<typeof commandInputSchema>) =>
  (schema.properties ?? {}) as Record<string, { type?: string; enum?: unknown[] }>;

test("commandInputSchema marks required args as required", () => {
  const schema = commandInputSchema(
    command({
      args: [
        { name: "source", required: true, description: "Source path" },
        { name: "target", required: false, description: "Target path" },
      ],
    }),
  );
  assert.deepEqual(schema.required, ["source"]);
  assert.equal(props(schema).source?.type, "string");
  assert.equal(props(schema).target?.type, "string");
});

test("commandInputSchema represents subcommands as an enum", () => {
  const schema = commandInputSchema(
    command({
      subcommands: [
        { name: "list", usage: "test list", summary: "List", mutates: false, examples: [] },
        { name: "add", usage: "test add", summary: "Add", mutates: true, examples: [] },
      ],
    }),
  );
  assert.deepEqual(schema.required, ["subcommand"]);
  assert.deepEqual(props(schema).subcommand?.enum, ["list", "add"]);
});

test("commandInputSchema maps boolean and string options", () => {
  const schema = commandInputSchema(
    command({
      options: {
        verbose: { type: "boolean", description: "Verbose output" },
        format: { type: "string", description: "Output format", value: "json" },
      },
    }),
  );
  assert.equal(props(schema).verbose?.type, "boolean");
  assert.equal(props(schema).format?.type, "string");
  assert.equal(props(schema).format?.enum, undefined, "the value is a help placeholder, not the only allowed value");
});

test("a string option accepts any value: init --start takes the starter id, not the placeholder", () => {
  const schema = commandInputSchema(
    command({ options: { start: { type: "string", description: "Starting point", value: "starter" } } }),
  );
  assert.equal(props(schema).start?.enum, undefined);
  assert.match(String((props(schema).start as { description?: string }).description), /value: starter/);
});

test("commandInputSchema includes dryRun when supported", () => {
  const schema = commandInputSchema(command({ dryRun: true }));
  assert.equal(props(schema).dryRun?.type, "boolean");
});
