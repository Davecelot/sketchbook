import { test } from "node:test";
import assert from "node:assert/strict";
import { BASELINE_MANIFEST } from "../generated/baseline-manifest.js";
import { validateManifest } from "../shared/manifest.js";

test("the bundled baseline manifest is current and non-empty", () => {
  const manifest = validateManifest(BASELINE_MANIFEST);
  assert.equal(manifest.protocolVersion, "1.0.0");
  assert.equal(manifest.envelopeVersion, 1);
  assert.ok(manifest.commands.length > 0);
  assert.ok(manifest.commands.some((command) => command.name === "capabilities"));
});
