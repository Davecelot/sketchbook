import { test } from "node:test";
import assert from "node:assert/strict";
import { commandPermissions } from "../server/permissions.js";
import type { ManifestCommand } from "../shared/manifest.js";

const command = (overrides: Partial<ManifestCommand> = {}): ManifestCommand => ({
  name: "mutate",
  group: "project",
  summary: "A test command.",
  usage: "sketchbook mutate",
  args: [],
  options: {},
  examples: [],
  mutates: true,
  ...overrides,
});

test("read operations do not assert edit", () => {
  const perm = commandPermissions("/project", command({ mutates: false, risk: "read" }), {});
  assert.equal(perm.checks.some((check) => check.action === "edit"), false);
});

test("write operations also assert the built-in edit boundary", () => {
  const perm = commandPermissions("/project", command(), {});
  assert.ok(perm.actions.includes("sketchbook.mutate"));
  assert.ok(perm.checks.some((check) => check.action === "edit" && check.resource === "/project"));
});

test("init outside the location asserts external_directory", () => {
  const perm = commandPermissions(
    "/project",
    command({ name: "init", risk: "write" }),
    { directory: "/elsewhere/project" },
  );
  assert.ok(perm.checks.some((check) => check.action === "external_directory"));
});

test("selected subcommand risk overrides the parent command risk", () => {
  const spec = command({
    risk: "write",
    subcommands: [
      { name: "remove", usage: "mutate remove", summary: "Remove", mutates: true, risk: "delete", examples: [] },
    ],
  });
  const perm = commandPermissions("/project", spec, { subcommand: "remove" });
  assert.ok(perm.actions.includes("sketchbook.delete"));
  assert.equal(perm.metadata.risk, "delete");
});

test("init inside the location does not assert external_directory", () => {
  const perm = commandPermissions(
    "/project",
    command({ name: "init", risk: "write" }),
    { directory: "/project/new-install" },
  );
  assert.equal(perm.checks.some((check) => check.action === "external_directory"), false);
});
