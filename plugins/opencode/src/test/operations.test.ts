import { test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { executeOperation, findCommand, loadCapabilities, splitInput, OperationError } from "../server/operations.js";
import type { CapabilitiesManifest, ManifestCommand } from "../shared/manifest.js";
import { makeEngineProject } from "./fixtures.js";

const command = (overrides: Partial<ManifestCommand> = {}): ManifestCommand => ({
  name: "mutate",
  group: "project",
  summary: "A mutating test command.",
  usage: "sketchbook mutate",
  args: [{ name: "target", required: true, description: "Target" }],
  options: { yes: { type: "boolean", description: "Confirm" } },
  examples: [],
  mutates: true,
  ...overrides,
});

const manifest = (commands: ManifestCommand[]): CapabilitiesManifest => ({
  protocolVersion: "1.0.0",
  envelopeVersion: 1,
  engine: { name: "@usesketchbook/cli", version: "0.0.0-test" },
  groups: { project: "Project" },
  commands,
});

const echoProject = async () => {
  const dir = await makeEngineProject("sketchbook-plugin-operations-");
  await writeFile(
    join(dir, "node_modules/@usesketchbook/cli/harness/cli.mjs"),
    `#!/usr/bin/env node
const [, , command, ...rest] = process.argv;
process.stdout.write(
  JSON.stringify({
    ok: true,
    command,
    changed: [],
    warnings: [],
    errors: [],
    next: null,
    data: rest,
  }),
);
`,
  );
  return dir;
};

test("loadCapabilities caches by location and refreshes on request", async () => {
  const dir = await makeEngineProject("sketchbook-plugin-capabilities-");
  try {
    const first = await loadCapabilities(dir);
    const second = await loadCapabilities(dir);
    assert.equal(first, second);
    const refreshed = await loadCapabilities(dir, { refresh: true });
    assert.notEqual(first, refreshed);
    assert.equal(first.protocolVersion, refreshed.protocolVersion);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("findCommand resolves a command and validates its subcommand", () => {
  const spec = command({ subcommands: [{ name: "apply", usage: "mutate apply", summary: "Apply", mutates: true, examples: [] }] });
  assert.equal(findCommand(manifest([spec]), "mutate"), spec);
  assert.equal(findCommand(manifest([spec]), "mutate", "apply"), spec);
  assert.throws(() => findCommand(manifest([spec]), "mutate", "missing"), OperationError);
  assert.throws(() => findCommand(manifest([spec]), "missing"), OperationError);
});

test("splitInput separates manifest args from options", () => {
  const spec = command();
  const { args, options } = splitInput({ target: ["one", "two"], yes: true, unknown: "ignored" }, spec);
  assert.deepEqual(args, ["one", "two"]);
  assert.deepEqual(options, { yes: true });
});

test("executeOperation requires engine trust for project-local engines", async () => {
  const dir = await echoProject();
  try {
    const asserted: Array<{ action: string; resources: string[] }> = [];
    const permission = {
      assert: async (input: { action: string; resources: string[] }) => {
        asserted.push(input);
      },
    } as unknown as Parameters<typeof executeOperation>[0]["permission"];

    const result = await executeOperation({
      root: dir,
      manifest: manifest([command({ mutates: false, risk: "read" })]),
      command: "mutate",
      args: ["target"],
      permission,
      sessionID: "session",
    });

    assert.equal(result.envelope.ok, true);
    assert.ok(asserted.some((check) => check.action === "sketchbook.engine"));
    assert.ok(asserted.some((check) => check.action === "sketchbook.run"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("executeOperation previews supported mutations by default", async () => {
  const dir = await echoProject();
  try {
    const result = await executeOperation({
      root: dir,
      manifest: manifest([command({ dryRun: true })]),
      command: "mutate",
      args: ["target"],
    });
    assert.equal(result.dryRun, true);
    assert.ok((result.envelope.data as string[]).includes("--dry-run"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("executeOperation applies when dryRun is false", async () => {
  const dir = await echoProject();
  try {
    const result = await executeOperation({
      root: dir,
      manifest: manifest([command({ dryRun: true })]),
      command: "mutate",
      args: ["target"],
      dryRun: false,
    });
    assert.equal(result.dryRun, false);
    assert.ok(!(result.envelope.data as string[]).includes("--dry-run"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("executeOperation rejects previews for commands without dry-run support", async () => {
  const dir = await echoProject();
  try {
    await assert.rejects(
      executeOperation({
        root: dir,
        manifest: manifest([command({ name: "hard", dryRun: false })]),
        command: "hard",
        args: ["target"],
        dryRun: true,
      }),
      OperationError,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
