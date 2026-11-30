import { test } from "node:test";
import assert from "node:assert/strict";
import { filePathFromToolInput } from "../server/guard-hooks.js";

test("guard hooks read the common file-path fields", () => {
  assert.equal(filePathFromToolInput({ file_path: "/project/src/index.ts" }), "/project/src/index.ts");
  assert.equal(filePathFromToolInput({ filePath: "/project/src/index.ts" }), "/project/src/index.ts");
  assert.equal(filePathFromToolInput({ path: "/project/src/index.ts" }), "/project/src/index.ts");
});

test("guard hooks ignore inputs without a usable path", () => {
  assert.equal(filePathFromToolInput(undefined), undefined);
  assert.equal(filePathFromToolInput({}), undefined);
  assert.equal(filePathFromToolInput({ file_path: "   " }), undefined);
  assert.equal(filePathFromToolInput({ file_path: 42 }), undefined);
});
