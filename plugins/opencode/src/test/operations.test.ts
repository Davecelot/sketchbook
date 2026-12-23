import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { executeOperation, findCommand, loadCapabilities, splitInput, previewOperation, applyPreview, getPreview, OperationError, PermissionRequiredError, StalePreviewError, setPreviewStoreLimit, resetPreviewStore } from "../server/operations.js";
import type { CapabilitiesManifest, ManifestCommand } from "../shared/manifest.js";
import { BASELINE_MANIFEST } from "../generated/baseline-manifest.js";
import { allowPermission, makeEngineProject, TEST_SESSION_ID } from "./fixtures.js";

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

const stateProject = async () => {
  const dir = await makeEngineProject("sketchbook-plugin-preview-");
  await writeFile(join(dir, "plan.txt"), "plan-a\n");
  await writeFile(
    join(dir, "node_modules/@usesketchbook/cli/harness/cli.mjs"),
    `#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const [, , command, ...rest] = process.argv;
const plan = readFileSync(join(process.cwd(), "plan.txt"), "utf8").trim();
if (!rest.includes("--dry-run")) writeFileSync(join(process.cwd(), "applied"), plan);
process.stdout.write(
  JSON.stringify({
    ok: true,
    command,
    changed: [plan],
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
    const first = await loadCapabilities(dir, {
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    const second = await loadCapabilities(dir, {
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    assert.equal(first, second);
    const refreshed = await loadCapabilities(dir, {
      refresh: true,
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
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

const baselineTokens = (): ManifestCommand => {
  const tokens = BASELINE_MANIFEST.commands.find((c) => c.name === "tokens");
  assert.ok(tokens, "the baseline manifest has tokens");
  return tokens;
};

test("splitInput leaves the subcommand out of the positional args", () => {
  const { args } = splitInput({ subcommand: "set", args: ["radius.style", "round"] }, baselineTokens());
  assert.deepEqual(args, ["radius.style", "round"]);
});

test("a tokens subcommand reaches the engine once", async () => {
  const dir = await echoProject();
  try {
    const tokens = baselineTokens();
    const result = await executeOperation({
      root: dir,
      manifest: manifest([tokens]),
      command: "tokens",
      subcommand: "set",
      ...splitInput({ subcommand: "set", args: ["radius.style", "round"] }, tokens),
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    assert.deepEqual(result.envelope.data, ["set", "--dry-run", "--json", "--", "radius.style", "round"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a read subcommand of a mutating command runs without --dry-run or a mutate ask", async () => {
  const dir = await echoProject();
  try {
    const tokens = baselineTokens();
    assert.equal(tokens.subcommands?.find((s) => s.name === "diff")?.mutates, false);
    const asked: string[] = [];
    const permission = {
      assert: async (input: { action: string }) => { asked.push(input.action); },
    } as unknown as Parameters<typeof executeOperation>[0]["permission"];
    const result = await executeOperation({
      root: dir,
      manifest: manifest([tokens]),
      command: "tokens",
      subcommand: "diff",
      permission,
      sessionID: TEST_SESSION_ID,
    });
    assert.equal(result.dryRun, false);
    assert.deepEqual(result.envelope.data, ["diff", "--json"]);
    assert.ok(!asked.includes("sketchbook.mutate"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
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
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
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
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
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
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
      }),
      OperationError,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("previews have deterministic fingerprints and unique operation IDs", async () => {
  const dir = await echoProject();
  try {
    const first = await previewOperation({
      root: dir,
      manifest: manifest([command({ dryRun: true })]),
      command: "mutate",
      args: ["target"],
      options: { yes: true },
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    const second = await previewOperation({
      root: dir,
      manifest: manifest([command({ dryRun: true })]),
      command: "mutate",
      args: ["target"],
      options: { yes: true },
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    assert.notEqual(first.id, second.id);
    assert.equal(first.fingerprint, second.fingerprint);
    assert.equal(first.status, "pending");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("applyPreview applies the current plan once", async () => {
  const dir = await stateProject();
  try {
    const preview = await previewOperation({
      root: dir,
      manifest: manifest([command({ dryRun: true })]),
      command: "mutate",
      args: ["target"],
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    assert.equal(preview.status, "pending");

    const applied = await applyPreview({
      operationID: preview.id,
      root: dir,
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    assert.equal(applied.dryRun, false);
    assert.equal(applied.envelope.changed[0], "plan-a");
    assert.equal(preview.status, "applied");

    await assert.rejects(
      applyPreview({
        operationID: preview.id,
        root: dir,
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
      }),
      StalePreviewError,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("applyPreview rejects stale plans without applying", async () => {
  const dir = await stateProject();
  try {
    const preview = await previewOperation({
      root: dir,
      manifest: manifest([command({ dryRun: true })]),
      command: "mutate",
      args: ["target"],
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    await writeFile(join(dir, "plan.txt"), "plan-b\n");

    await assert.rejects(
      applyPreview({
        operationID: preview.id,
        root: dir,
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
      }),
      StalePreviewError,
    );
    assert.equal(preview.status, "stale");
    assert.equal(getPreview(preview.id)?.status, "stale");

    const exists = await (await import("node:fs/promises")).access(join(dir, "applied")).then(() => true, () => false);
    assert.equal(exists, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("applyPreview rejects a preview from another location", async () => {
  const first = await stateProject();
  const second = await echoProject();
  try {
    const preview = await previewOperation({
      root: first,
      manifest: manifest([command({ dryRun: true })]),
      command: "mutate",
      args: ["target"],
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    await assert.rejects(
      applyPreview({
        operationID: preview.id,
        root: second,
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
      }),
      StalePreviewError,
    );
    assert.equal(preview.status, "pending");
  } finally {
    await rm(first, { recursive: true, force: true });
    await rm(second, { recursive: true, force: true });
  }
});

test("previewOperation requires dry-run support", async () => {
  const dir = await echoProject();
  try {
    await assert.rejects(
      previewOperation({
        root: dir,
        manifest: manifest([command({ name: "hard", dryRun: false })]),
        command: "hard",
        args: ["target"],
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
      }),
      OperationError,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------ fail-closed gates

test("a mutating apply without a permission context is rejected and the engine never runs", async () => {
  const dir = await makeEngineProject("sketchbook-plugin-failclosed-");
  await writeFile(
    join(dir, "node_modules/@usesketchbook/cli/harness/cli.mjs"),
    `#!/usr/bin/env node
import { appendFileSync } from "node:fs";
import { join } from "node:path";
appendFileSync(join(process.cwd(), "runs.log"), process.argv.slice(2).join(" ") + "\\n");
process.stdout.write(JSON.stringify({ ok: true, command: process.argv[2], changed: [], warnings: [], errors: [], next: null, data: null }));
`,
  );
  try {
    await assert.rejects(
      executeOperation({
        root: dir,
        manifest: manifest([command({ dryRun: true })]),
        command: "mutate",
        args: ["target"],
        dryRun: false,
      }),
      (error: PermissionRequiredError) => {
        assert.equal(error.code, "SKETCHBOOK_PERMISSION_DENIED");
        assert.match(error.message, /permission context/);
        return true;
      },
    );
    // Zero engine runs: not even a capabilities load or a dry run happened.
    const ran = await readFile(join(dir, "runs.log"), "utf8").then(
      () => true,
      () => false,
    );
    assert.equal(ran, false, "no permission context means zero engine invocations");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a project-local engine cannot be executed without engine trust", async () => {
  const dir = await makeEngineProject("sketchbook-plugin-trust-");
  try {
    await assert.rejects(
      loadCapabilities(dir),
      PermissionRequiredError,
    );
    // A read command against a project engine still needs the context.
    await assert.rejects(
      executeOperation({
        root: dir,
        manifest: manifest([command({ mutates: false, risk: "read" })]),
        command: "mutate",
        args: ["target"],
      }),
      PermissionRequiredError,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a read-only operation against the bundled engine works without a permission context", async () => {
  // No package.json in the location: engine resolution falls back to the
  // plugin's own reviewed bundled engine, which stays permissionless.
  const dir = await mkdtemp(join(tmpdir(), "sketchbook-plugin-bundled-"));
  try {
    const result = await executeOperation({
      root: dir,
      manifest: manifest([command({ name: "capabilities", mutates: false, risk: "read" })]),
      command: "capabilities",
      args: [],
    });
    assert.equal(result.engine.source, "bundled");
    assert.equal(result.envelope.ok, true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------ bounded capability load

test("a hanging engine capability load is aborted with a typed timeout", async () => {
  const dir = await makeEngineProject("sketchbook-plugin-caps-hang-", { delayMs: 500 });
  try {
    await assert.rejects(
      loadCapabilities(dir, {
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
        timeoutMs: 50,
      }),
      (error: { code?: string }) => {
        assert.equal(error.code, "SKETCHBOOK_TIMEOUT");
        return true;
      },
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------ staleness pin

test("a preview made with engine A is unapplyable once the engine changes", async () => {
  const dir = await stateProject();
  try {
    const preview = await previewOperation({
      root: dir,
      manifest: manifest([command({ dryRun: true })]),
      command: "mutate",
      args: ["target"],
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    // The engine dependency changes between preview and apply.
    const engineManifest = join(dir, "node_modules/@usesketchbook/cli/package.json");
    await writeFile(engineManifest, JSON.stringify({ name: "@usesketchbook/cli", version: "9.9.9" }));

    await assert.rejects(
      applyPreview({
        operationID: preview.id,
        root: dir,
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
      }),
      (error: StalePreviewError) => {
        assert.equal(error.code, "SKETCHBOOK_STALE_PREVIEW");
        assert.match(error.message, /was made with 0\.0\.0-test/);
        assert.match(error.message, /9\.9\.9/);
        return true;
      },
    );
    assert.equal(preview.status, "stale");
    // Nothing was applied.
    const applied = await readFile(join(dir, "applied"), "utf8").then(
      () => true,
      () => false,
    );
    assert.equal(applied, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------ preview eviction pin

test("the oldest preview becomes unapplyable after the store bound", async () => {
  const previousLimit = 64;
  resetPreviewStore();
  setPreviewStoreLimit(2);
  const dir = await echoProject();
  try {
    const makePreview = () =>
      previewOperation({
        root: dir,
        manifest: manifest([command({ dryRun: true })]),
        command: "mutate",
        args: ["target"],
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
      });
    const first = await makePreview();
    await makePreview();
    const third = await makePreview();

    await assert.rejects(
      applyPreview({ operationID: first.id, root: dir }),
      (error: StalePreviewError) => {
        assert.equal(error.code, "SKETCHBOOK_STALE_PREVIEW");
        assert.match(error.message, /Unknown Sketchbook preview/);
        return true;
      },
    );
    assert.equal(getPreview(first.id), undefined);
    // A newer preview is still applyable.
    const applied = await applyPreview({
      operationID: third.id,
      root: dir,
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    assert.equal(applied.dryRun, false);
  } finally {
    setPreviewStoreLimit(previousLimit);
    await rm(dir, { recursive: true, force: true });
  }
});
