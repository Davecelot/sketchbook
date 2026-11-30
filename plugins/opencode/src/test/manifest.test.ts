import { test } from "node:test";
import assert from "node:assert/strict";
import { validateManifest, CompatibilityError, type CapabilitiesManifest } from "../shared/manifest.js";

const baseManifest = (): CapabilitiesManifest => ({
  protocolVersion: "1.0.0",
  envelopeVersion: 1,
  engine: { name: "@usesketchbook/cli", version: "0.9.1" },
  groups: { meta: "Meta commands" },
  commands: [
    {
      name: "capabilities",
      group: "meta",
      summary: "List capabilities.",
      usage: "sketchbook capabilities",
      args: [],
      options: {},
      examples: [],
      mutates: false,
      project: false,
    },
  ],
});

test("validateManifest accepts a current manifest", () => {
  const manifest = validateManifest(baseManifest());
  assert.equal(manifest.engine.version, "0.9.1");
});

test("validateManifest rejects an unsupported protocol version", () => {
  const manifest = baseManifest();
  manifest.protocolVersion = "2.0.0";
  assert.throws(() => validateManifest(manifest), CompatibilityError);
});

test("validateManifest rejects an unsupported envelope version", () => {
  const manifest = baseManifest();
  manifest.envelopeVersion = 99;
  assert.throws(() => validateManifest(manifest), CompatibilityError);
});

test("validateManifest rejects a manifest missing engine info", () => {
  const manifest = { ...baseManifest(), engine: { name: "", version: "" } };
  assert.throws(() => validateManifest(manifest), CompatibilityError);
});

test("validateManifest normalizes and validates every command", () => {
  const manifest = baseManifest();
  manifest.commands[0]!.risk = "read";
  manifest.commands[0]!.args = [
    { name: "target", required: true, variadic: true, description: "Target path" },
  ];
  manifest.commands[0]!.options = {
    yes: { type: "boolean", description: "Confirm" },
  };
  manifest.commands[0]!.subcommands = [
    { name: "apply", usage: "capabilities apply", summary: "Apply.", mutates: true, risk: "write", examples: [] },
  ];

  const validated = validateManifest(manifest);
  assert.equal(validated.commands[0]!.risk, "read");
  assert.equal(validated.commands[0]!.args[0]!.variadic, true);
  assert.equal(validated.commands[0]!.options.yes?.type, "boolean");
  assert.equal(validated.commands[0]!.subcommands?.[0]!.risk, "write");
});

test("validateManifest rejects malformed command metadata", () => {
  const manifest = baseManifest();
  (manifest.commands[0] as Partial<CapabilitiesManifest["commands"][number]>).usage = "";
  assert.throws(() => validateManifest(manifest), CompatibilityError);
});

test("validateManifest rejects an invalid risk", () => {
  const manifest = baseManifest();
  (manifest.commands[0] as unknown as Record<string, unknown>).risk = "dangerous";
  assert.throws(() => validateManifest(manifest), CompatibilityError);
});

test("validateManifest rejects duplicate commands", () => {
  const manifest = baseManifest();
  manifest.commands = [...manifest.commands, ...manifest.commands];
  assert.throws(() => validateManifest(manifest), CompatibilityError);
});

test("validateManifest rejects unknown command groups", () => {
  const manifest = baseManifest();
  manifest.commands[0]!.group = "unknown";
  assert.throws(() => validateManifest(manifest), CompatibilityError);
});

test("validateManifest rejects duplicate subcommands", () => {
  const manifest = baseManifest();
  manifest.commands[0]!.subcommands = [
    { name: "apply", usage: "capabilities apply", summary: "Apply.", mutates: true, examples: [] },
    { name: "apply", usage: "capabilities apply", summary: "Apply.", mutates: true, examples: [] },
  ];
  assert.throws(() => validateManifest(manifest), CompatibilityError);
});
