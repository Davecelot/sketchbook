import { test } from "node:test";
import assert from "node:assert/strict";
import { inspectProtectedPath, isProtectedPath, PROTECTED_PATH_PATTERNS } from "../server/guards.js";

test("generated outputs are protected", () => {
  assert.equal(isProtectedPath("/project", "/project/generated/css/tokens.css"), true);
  assert.equal(isProtectedPath("/project", "/project/src/components/button/button.styles.ts"), true);
  assert.equal(isProtectedPath("/project", "/project/src/index.ts"), true);
  assert.equal(isProtectedPath("/project", "/project/spec/tokens/foundation/color.json"), true);
  assert.equal(isProtectedPath("/project", "/project/spec/tokens/interface.json"), true);
});

test("owned project files are not protected", () => {
  assert.equal(isProtectedPath("/project", "/project/src/components/button/Button.ts"), false);
  assert.equal(isProtectedPath("/project", "/project/spec/tokens/semantic/light.tokens.json"), false);
  assert.equal(isProtectedPath("/project", "/project/spec/components/button/contract.json"), false);
});

test("paths outside the project follow the external boundary instead", () => {
  assert.equal(isProtectedPath("/project", "/shared/generated/css/tokens.css"), false);
  assert.equal(inspectProtectedPath("/project", "/shared/generated/css/tokens.css").pattern, undefined);
});

test("protected results name the matching pattern", () => {
  const inspected = inspectProtectedPath("/project", "/project/generated/css/tokens.css");
  assert.equal(inspected.protected, true);
  assert.equal(inspected.pattern, PROTECTED_PATH_PATTERNS[0]);
});
