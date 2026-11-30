import { test } from "node:test";
import assert from "node:assert/strict";
import { commandPermissions } from "../server/permissions.js";
import { resolve } from "node:path";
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

// ------------------------------------------------------- path-ish arg auditing

test("a mutating command with an outside-path arg asserts external_directory", () => {
  const perm = commandPermissions("/project", command(), {
    args: ["/elsewhere/target"],
    options: {},
  });
  const external = perm.checks.filter((check) => check.action === "external_directory");
  assert.equal(external.length, 1);
  assert.equal(external[0]!.resource, "/elsewhere/target/*");
});

test("an outside relative arg asserts external_directory with its resolved path", () => {
  const perm = commandPermissions("/project", command(), {
    args: ["../../outside/target"],
    options: {},
  });
  assert.ok(
    perm.checks.some(
      (check) =>
        check.action === "external_directory" &&
        check.resource.startsWith(resolve("/outside/target")),
    ),
  );
});

test("in-root path args never assert external_directory", () => {
  const perm = commandPermissions("/project", command(), {
    args: ["/project/components", "relative/child"],
    options: {},
  });
  assert.equal(perm.checks.some((check) => check.action === "external_directory"), false);
});

test("flag-shaped values are not mistaken for paths", () => {
  const perm = commandPermissions("/project", command(), {
    args: ["--verbose", "-x", "--output"],
    options: {},
  });
  assert.equal(perm.checks.some((check) => check.action === "external_directory"), false);
});

test("outside string option values on mutating commands are audited, not just args", () => {
  const perm = commandPermissions("/project", command(), {
    args: [],
    options: { out: "/elsewhere/bundle" },
  });
  assert.ok(
    perm.checks.some(
      (check) =>
        check.action === "external_directory" &&
        check.resource === "/elsewhere/bundle/*",
    ),
  );
});

test("read-only commands are never audited for outside path args", () => {
  const perm = commandPermissions("/project", command({ mutates: false, risk: "read" }), {
    args: ["/elsewhere/target"],
    options: {},
  });
  assert.equal(perm.checks.some((check) => check.action === "external_directory"), false);
});
