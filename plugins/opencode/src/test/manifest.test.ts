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
