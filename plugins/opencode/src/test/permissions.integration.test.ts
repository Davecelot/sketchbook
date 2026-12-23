import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  commandPermissions,
  directoryInputFrom,
  isWithin,
} from "../server/permissions.js";
import {
  applyPreview,
  executeOperation,
  previewOperation,
} from "../server/operations.js";
import {
  RPC_ERROR_CODES,
  createSketchbookRpcHandlers,
  resetOperations,
} from "../server/rpc.js";
import { BASELINE_MANIFEST } from "../generated/baseline-manifest.js";
import type { CommandRisk, ManifestCommand } from "../shared/manifest.js";
import { COMMAND_RISKS } from "../shared/manifest.js";
import { makeEngineProject, allowPermission, TEST_SESSION_ID, STUB_ENGINE_VERSION } from "./fixtures.js";

type PermissionArg = NonNullable<
  Parameters<typeof createSketchbookRpcHandlers>[0]["permission"]
>;

interface AssertCall {
  action: string;
  resource: string;
  metadata?: Record<string, unknown>;
}

interface PermissionMock {
  permission: PermissionArg;
  calls: AssertCall[];
  deny: (deny?: (action: string) => boolean) => void;
}

/**
 * Mocks the host permission surface the way the other plugin tests do: every
 * `assert` is recorded, and an optional predicate turns an action into a
 * denial (the host rejects by throwing).
 */
const permissionMock = (_root: string): PermissionMock => {
  const calls: AssertCall[] = [];
  let denyFn: ((action: string) => boolean) | undefined;
  const permission = {
    assert: async (input: {
      action: string;
      resources: string[];
      metadata?: Record<string, unknown>;
    }) => {
      calls.push({
        action: input.action,
        resource: input.resources[0] ?? "",
        ...(input.metadata ? { metadata: input.metadata } : {}),
      });
      if (denyFn?.(input.action)) {
        throw new Error(`${input.action} denied by policy`);
      }
    },
  } as unknown as PermissionArg;
  return {
    permission,
    calls,
    deny: (deny) => {
      denyFn = deny;
    },
  };
};

const rejectsType = (
  promise: Promise<unknown>,
  type: string,
  code?: string,
): Promise<unknown> =>
  assert.rejects(promise, (error: { type?: string; data?: { code?: string } }) => {
    assert.equal(error.type, type);
    if (code) assert.equal(error.data?.code, code);
    return true;
  }) as never;

const tmpProject = (prefix: string): Promise<string> => mkdtemp(join(tmpdir(), prefix));

const readLog = async (root: string, name: string): Promise<string[]> => {
  try {
    return (await readFile(join(root, name), "utf8")).split("\n").filter(Boolean);
  } catch {
    return [];
  }
};

const manifestObject = (commands: ManifestCommand[]): Record<string, unknown> => ({
  ok: true,
  command: "capabilities",
  changed: [],
  warnings: [],
  errors: [],
  next: null,
  data: {
    protocolVersion: "1.0.0",
    envelopeVersion: 1,
    engine: { name: "@usesketchbook/cli", version: STUB_ENGINE_VERSION },
    groups: { project: "Project" },
    commands,
  },
});

const spec = (overrides: Partial<ManifestCommand> = {}): ManifestCommand => ({
  name: "mutate",
  group: "project",
  summary: "A mutating test command.",
  usage: "sketchbook mutate",
  args: [],
  options: {},
  examples: [],
  mutates: true,
  ...overrides,
});

// An engine that logs a start line and an end line per invocation (runs.log),
// serves the given capabilities manifest, and optionally pauses mid-run so
// concurrency (or its absence) is observable in the log order.
const loggingProject = async (
  prefix: string,
  commands: ManifestCommand[],
  { delayMs = 0 } = {},
): Promise<string> => {
  const dir = await makeEngineProject(prefix);
  await writeFile(
    join(dir, "node_modules/@usesketchbook/cli/harness/cli.mjs"),
    `#!/usr/bin/env node
import { appendFileSync } from "node:fs";
import { join } from "node:path";
const [, , command] = process.argv;
const argv = process.argv.slice(2).join(" ");
const log = (line) => appendFileSync(join(process.cwd(), "runs.log"), line + "\\n");
log("start " + argv);
if (command === "capabilities") {
  log("end " + command);
  process.stdout.write(${JSON.stringify(JSON.stringify(manifestObject(commands)))});
} else {
  if (${delayMs}) await new Promise((resolve) => setTimeout(resolve, ${delayMs}));
  log("end " + command);
  process.stdout.write(JSON.stringify({
    ok: true,
    command,
    changed: [],
    warnings: [],
    errors: [],
    next: null,
    data: null,
  }));
}
`,
  );
  return dir;
};

// ------------------------------------------------------------- risk ladder

const RISK_ACTIONS: Record<CommandRisk, string[]> = {
  read: ["sketchbook.run"],
  write: ["sketchbook.run", "sketchbook.mutate"],
  delete: ["sketchbook.run", "sketchbook.mutate", "sketchbook.delete"],
  "external-write": ["sketchbook.run", "sketchbook.mutate", "sketchbook.external"],
  install: ["sketchbook.run", "sketchbook.mutate", "sketchbook.install"],
  upgrade: ["sketchbook.run", "sketchbook.mutate", "sketchbook.upgrade"],
  privileged: ["sketchbook.run", "sketchbook.mutate", "sketchbook.privileged"],
};

const expectedFor = (mutates: boolean, risk?: CommandRisk): string[] =>
  RISK_ACTIONS[risk ?? (mutates ? "write" : "read")];

test("every command and subcommand in the baseline manifest maps risk to the permission ladder", () => {
  const root = "/project";
  for (const command of BASELINE_MANIFEST.commands) {
    const risk = command.risk ?? (command.mutates ? "write" : "read");
    const expected = [...expectedFor(command.mutates, command.risk)];
    if (command.name === "init") expected.push("sketchbook.init");
    const topLevel = commandPermissions(root, command, {});
    assert.deepEqual(
      [...topLevel.actions].sort(),
      [...expected].sort(),
      `command ${command.name} actions follow its risk (${command.risk})`,
    );
    assert.equal(
      topLevel.checks.some((check) => check.action === "edit"),
      risk !== "read",
      `command ${command.name} asserts edit exactly when it is not read-only`,
    );
    // In-root targets never assert external_directory.
    assert.equal(
      topLevel.checks.some((check) => check.action === "external_directory"),
      false,
      `command ${command.name} targets the location and stays internal`,
    );
    if (command.name === "init") {
      assert.ok(topLevel.actions.includes("sketchbook.init"));
    } else {
      assert.equal(
        topLevel.actions.includes("sketchbook.init"),
        false,
        `only init asserts sketchbook.init (${command.name} does not)`,
      );
    }
    for (const subcommand of command.subcommands ?? []) {
      const perm = commandPermissions(root, command, { subcommand: subcommand.name });
      assert.deepEqual(
        [...perm.actions].sort(),
        [...expectedFor(subcommand.mutates, subcommand.risk ?? command.risk)].sort(),
        `subcommand ${command.name} ${subcommand.name} actions follow its risk`,
      );
      assert.equal(perm.metadata.risk, subcommand.risk ?? command.risk ?? (subcommand.mutates ? "write" : "read"));
    }
  }
});

test("the baseline manifest exercises every manifest risk in the ladder", () => {
  const seen = new Set<CommandRisk>();
  for (const command of BASELINE_MANIFEST.commands) {
    if (command.risk) seen.add(command.risk);
    for (const subcommand of command.subcommands ?? []) {
      if (subcommand.risk) seen.add(subcommand.risk);
    }
  }
  for (const risk of ["read", "write", "delete", "install", "upgrade"] as const) {
    assert.ok(seen.has(risk), `the baseline manifest pins the ${risk} rung`);
  }
  // external-write and privileged are valid rungs the baseline does not use;
  // they are pinned by the synthetic commands below.
});

test("every risk rung maps to its documented permission actions", () => {
  const root = "/project";
  for (const risk of COMMAND_RISKS) {
    const perm = commandPermissions(root, spec({ risk }), {});
    assert.deepEqual(
      [...perm.actions].sort(),
      [...RISK_ACTIONS[risk]].sort(),
      `risk ${risk} maps to its ladder actions`,
    );
    assert.equal(perm.metadata.risk, risk);
    assert.equal(
      perm.checks.some((check) => check.action === "edit"),
      risk !== "read",
    );
    if (risk === "read") {
      assert.equal(
        perm.actions.includes("sketchbook.mutate"),
        false,
        "read commands never assert mutate",
      );
    }
  }
  // A legacy manifest without risk falls back to the mutation-based default.
  assert.deepEqual(
    [...commandPermissions(root, spec({ mutates: false }), {}).actions].sort(),
    ["sketchbook.run"],
  );
  assert.ok(
    commandPermissions(root, spec({ mutates: true }), {}).actions.includes("sketchbook.mutate"),
  );
});

// ------------------------------------------------------ external_directory

test("external_directory is asserted from outside the project root only", () => {
  const root = "/tmp/sketch/project";
  const outside = "/tmp/sketch/other/project";
  const init = spec({ name: "init", risk: "write" });

  const external = commandPermissions(root, init, { directory: outside });
  const externalCheck = external.checks.find(
    (check) => check.action === "external_directory",
  );
  assert.ok(externalCheck, "init outside the location asserts external_directory");
  assert.equal(externalCheck.resource, `${outside}/*`);
  // The init target itself is the new directory, not the location.
  assert.deepEqual(external.resources, [outside]);

  // Inside the location (including a fresh subdirectory) stays internal.
  const internal = commandPermissions(root, init, { directory: join(root, "fresh") });
  assert.equal(
    internal.checks.some((check) => check.action === "external_directory"),
    false,
  );

  // Siblings that share a path prefix are still outside the root.
  const sibling = commandPermissions(root, init, { directory: "/tmp/sketch/project-evil" });
  assert.ok(
    sibling.checks.some((check) => check.action === "external_directory"),
    "a sibling directory sharing a prefix is external",
  );
  assert.equal(isWithin(root, "/tmp/sketch/project-evil"), false);
  assert.equal(isWithin(root, root), true);
  assert.equal(isWithin(root, join(root, "nested", "deep")), true);
});

test("non-init commands target the location but audit outside directory options", () => {
  const perm = commandPermissions(
    "/tmp/sketch/project",
    spec({ risk: "write" }),
    { directory: "/tmp/sketch/elsewhere" },
  );
  // The run/edit target is still the active location...
  assert.deepEqual(perm.resources, ["/tmp/sketch/project"]);
  // ...but an out-of-root path value on a mutating command asserts
  // external_directory, exactly like an out-of-root init target.
  const external = perm.checks.filter((check) => check.action === "external_directory");
  assert.equal(external.length, 1);
  assert.equal(external[0]!.resource, "/tmp/sketch/elsewhere/*");
});

// ------------------------------------------- decision/permission × RPC layer

test("a permission denial maps to sketchbook_permission and nothing is written", async () => {
  resetOperations();
  const dir = await loggingProject("sketchbook-plugin-rpc-deny-", [
    spec({ dryRun: true, risk: "write" }),
  ]);
  try {
    const mock = permissionMock(dir);
    // Engine trust is granted; the mutation itself is denied.
    mock.deny((action) => action === "sketchbook.mutate");
    const handlers = createSketchbookRpcHandlers({
      root: dir,
      permission: mock.permission,
      sessionID: "test-session",
    });
    await rejectsType(
      handlers.run({ command: "mutate", args: [], dryRun: false }, {}),
      "sketchbook_permission",
      RPC_ERROR_CODES.permission,
    );
    // The mutation never reached the engine: the engine logs every run, and
    // no mutate invocation appears.
    const log = await readLog(dir, "runs.log");
    assert.equal(
      log.some((line) => line.includes("mutate")),
      false,
      "a denied mutation never spawns the engine for the command",
    );
    // The failed operation is still tracked with a terminal status.
    const status = await handlers.status({}, {});
    const entry = (status.operations as Array<{ status: string }>)[0];
    assert.equal(entry?.status, "failed");
    // The denial came from the mutate check, after engine trust and run.
    const actions = mock.calls.map((call) => call.action);
    assert.ok(actions.includes("sketchbook.engine"));
    assert.ok(actions.includes("sketchbook.run"));
    assert.ok(actions.includes("sketchbook.mutate"));
    assert.equal(actions.indexOf("sketchbook.mutate"), actions.length - 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("denying the built-in edit boundary also blocks a mutation", async () => {
  resetOperations();
  const dir = await loggingProject("sketchbook-plugin-rpc-edit-", [
    spec({ dryRun: true, risk: "write" }),
  ]);
  try {
    const mock = permissionMock(dir);
    mock.deny((action) => action === "edit");
    const handlers = createSketchbookRpcHandlers({
      root: dir,
      permission: mock.permission,
      sessionID: "test-session",
    });
    await rejectsType(
      handlers.run({ command: "mutate", args: [], dryRun: false }, {}),
      "sketchbook_permission",
      RPC_ERROR_CODES.permission,
    );
    const log = await readLog(dir, "runs.log");
    assert.equal(
      log.some((line) => line.includes("mutate")),
      false,
      "denying edit blocks the mutation the same way",
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a mutating RPC preview asserts engine and run, but no write checks", async () => {
  resetOperations();
  const dir = await loggingProject("sketchbook-plugin-rpc-preview-checks-", [
    spec({ dryRun: true, risk: "write" }),
  ]);
  try {
    const mock = permissionMock(dir);
    const handlers = createSketchbookRpcHandlers({
      root: dir,
      permission: mock.permission,
      sessionID: "test-session",
    });
    const result = await handlers.run({ command: "mutate", args: [] }, {});
    // Preview-by-default propagation: the dry run is reported in the envelope.
    assert.equal(result.dryRun, true);
    assert.equal(
      mock.calls.some((call) => call.action === "sketchbook.mutate"),
      false,
      "a dry run does not ask to mutate",
    );
    assert.equal(
      mock.calls.some((call) => call.action === "edit"),
      false,
      "a dry run does not ask to edit",
    );
    assert.ok(
      mock.calls.some((call) => call.action === "sketchbook.engine"),
      "engine trust is still asserted",
    );
    assert.ok(
      mock.calls.some((call) => call.action === "sketchbook.run"),
      "sketchbook.run is still asserted",
    );
    // The engine actually ran, as a dry run: one capabilities load plus one
    // dry-run mutation, each with a start and an end line.
    const log = await readLog(dir, "runs.log");
    assert.equal(log.filter((line) => line.includes("mutate")).length, 2);
    assert.equal(
      log.filter((line) => line.startsWith("start") && line.includes("--dry-run")).length,
      1,
      "the mutation ran once, as a dry run",
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("one preview and apply asks the write checks exactly once", async () => {
  resetOperations();
  const dir = await loggingProject("sketchbook-plugin-apply-one-ask-", [
    spec({ dryRun: true, risk: "write" }),
  ]);
  try {
    const mock = permissionMock(dir);
    const preview = await previewOperation({
      root: dir,
      command: "mutate",
      args: [],
      permission: mock.permission,
      sessionID: TEST_SESSION_ID,
    });
    assert.equal(
      mock.calls.filter((call) => call.action === "sketchbook.mutate").length,
      0,
      "the preview asks no mutate check",
    );
    assert.equal(
      mock.calls.filter((call) => call.action === "edit").length,
      0,
      "the preview asks no edit check",
    );
    mock.calls.length = 0;
    await applyPreview({
      operationID: preview.id,
      root: dir,
      permission: mock.permission,
      sessionID: TEST_SESSION_ID,
    });

    assert.equal(
      mock.calls.filter((call) => call.action === "sketchbook.mutate").length,
      1,
      "the real write asks mutate exactly once",
    );
    assert.equal(
      mock.calls.filter((call) => call.action === "edit").length,
      1,
      "the real write asks edit exactly once",
    );
    // Re-validation stays a dry run; only the final mutation is the write.
    const log = await readLog(dir, "runs.log");
    const starts = log.filter((line) => line.startsWith("start"));
    assert.equal(starts.filter((line) => line.includes("--dry-run")).length, 2);
    assert.equal(
      starts.filter((line) => !line.includes("--dry-run") && !line.includes("capabilities")).length,
      1,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------ mutation serialization

test("concurrent mutations on one location run back to back, reads stay concurrent", async () => {
  resetOperations();
  const delayMs = 150;
  const dir = await loggingProject(
    "sketchbook-plugin-serial-",
    [
      spec({ dryRun: true, risk: "write" }),
      spec({ name: "probe", mutates: false, risk: "read" }),
    ],
    { delayMs },
  );
  try {
    // Two mutating operations: the second must wait for the first to finish.
    const [first, second] = await Promise.all([
      executeOperation({
        root: dir,
        command: "mutate",
        dryRun: false,
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
      }),
      executeOperation({
        root: dir,
        command: "mutate",
        dryRun: false,
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
      }),
    ]);
    assert.equal(first.envelope.ok, true);
    assert.equal(second.envelope.ok, true);

    const lines = await readLog(dir, "runs.log");
    const phaseIndex = (phase: "start" | "end", name: string): number[] =>
      lines
        .map((line, index) =>
          line.startsWith(phase) && line.includes(name) ? index : -1,
        )
        .filter((index) => index >= 0);

    const mutStarts = phaseIndex("start", "mutate");
    const mutEnds = phaseIndex("end", "mutate");
    assert.equal(mutStarts.length, 2, "each mutation started exactly once");
    assert.equal(mutEnds.length, 2, "each mutation ended exactly once");
    assert.ok(
      mutStarts[0]! < mutEnds[0]! && mutEnds[0]! < mutStarts[1]! && mutStarts[1]! < mutEnds[1]!,
      `mutations never interleave: ${JSON.stringify(lines)}`,
    );

    // Two read operations on the same location overlap: serialization covers
    // mutations only. Both reads start before either one ends.
    const readDir = await loggingProject(
      "sketchbook-plugin-serial-read-",
      [spec({ name: "probe", mutates: false, risk: "read" })],
      { delayMs },
    );
    try {
      await Promise.all([
        executeOperation({
          root: readDir,
          command: "probe",
          permission: allowPermission(),
          sessionID: TEST_SESSION_ID,
        }),
        executeOperation({
          root: readDir,
          command: "probe",
          permission: allowPermission(),
          sessionID: TEST_SESSION_ID,
        }),
      ]);
      const readLines = await readLog(readDir, "runs.log");
      const phaseIndexOf = (phase: "start" | "end"): number[] =>
        readLines
          .map((line, index) => (line.startsWith(phase) && line.includes("probe") ? index : -1))
          .filter((index) => index >= 0);
      const readStarts = phaseIndexOf("start");
      const readEnds = phaseIndexOf("end");
      assert.equal(readStarts.length, 2);
      assert.equal(readEnds.length, 2);
      assert.ok(
        Math.max(...readStarts) < Math.min(...readEnds),
        `reads overlap: ${JSON.stringify(readLines)}`,
      );
    } finally {
      await rm(readDir, { recursive: true, force: true });
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("the same preview applied twice concurrently applies exactly once", async () => {
  resetOperations();
  const dir = await loggingProject("sketchbook-plugin-apply-", [
    spec({ dryRun: true, risk: "write" }),
  ]);
  try {
    const preview = await previewOperation({
      root: dir,
      command: "mutate",
      args: [],
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    const [first, second] = await Promise.allSettled([
      applyPreview({
        operationID: preview.id,
        root: dir,
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
      }),
      applyPreview({
        operationID: preview.id,
        root: dir,
        permission: allowPermission(),
        sessionID: TEST_SESSION_ID,
      }),
    ]);
    const fulfilled = [first, second].filter(
      (outcome) => outcome.status === "fulfilled",
    );
    const rejected = [first, second].filter(
      (outcome): outcome is PromiseRejectedResult =>
        outcome.status === "rejected",
    );
    assert.equal(fulfilled.length, 1, "exactly one apply wins");
    assert.equal(rejected.length, 1, "the loser is rejected");
    assert.match(String(rejected[0]?.reason?.message ?? ""), /already applied/);
    assert.equal(preview.status, "applied");

    // Engine invocations: one capabilities load, the initial preview, one
    // re-validation preview, and exactly one real apply.
    const log = await readLog(dir, "runs.log");
    const starts = log.filter((line) => line.startsWith("start"));
    const applies = starts.filter(
      (line) => !line.includes("--dry-run") && !line.includes("capabilities"),
    );
    assert.equal(applies.length, 1, "the mutation runs exactly once");
    assert.equal(starts.filter((line) => line.includes("--dry-run")).length, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("mutations called together run in the order they were called, over one capabilities load", async () => {
  resetOperations();
  const dir = await loggingProject("sketchbook-plugin-order-", [spec({ dryRun: true, risk: "write" })], { delayMs: 50 });
  try {
    const call = (value: string) => executeOperation({
      root: dir,
      command: "mutate",
      args: [value],
      dryRun: false,
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    await Promise.all([call("first"), call("second"), call("third")]);
    const lines = await readLog(dir, "runs.log");
    assert.equal(lines.filter((line) => line.startsWith("start capabilities")).length, 1, JSON.stringify(lines));
    const starts = lines.filter((line) => line.startsWith("start mutate")).map((line) => {
      const parts = line.split(" ");
      const dash = parts.indexOf("--");
      return dash === -1 ? parts[2] : parts[dash + 1];
    });
    assert.deepEqual(starts, ["first", "second", "third"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a failed queued mutation does not block the next one or leak rejections", async () => {  resetOperations();
  const dir = await loggingProject("sketchbook-plugin-queue-", [
    spec({ dryRun: true, risk: "write" }),
    spec({ name: "probe", mutates: false, risk: "read" }),
  ]);
  try {
    const mock = permissionMock(dir);
    let denials = 0;
    mock.deny((action) => {
      if (action === "sketchbook.mutate") {
        // Deny only the first mutation; the queued one is allowed through.
        return denials++ === 0;
      }
      return false;
    });
    const runOperation = () =>
      executeOperation({
        root: dir,
        command: "mutate",
        dryRun: false,
        permission: mock.permission,
        sessionID: "test-session",
      });
    const [firstOutcome, secondOutcome] = await Promise.allSettled([
      runOperation(),
      runOperation(),
    ]);
    // Denial order between the two queued operations is not deterministic;
    // exactly one is denied and the other still reaches the engine.
    const outcomes = [firstOutcome, secondOutcome];
    assert.equal(outcomes.filter((o) => o.status === "rejected").length, 1, "the denied mutation fails");
    assert.equal(outcomes.filter((o) => o.status === "fulfilled").length, 1, "the queued mutation still runs");
    const log = await readLog(dir, "runs.log");
    assert.equal(
      log.some((line) => !line.includes("capabilities") && !line.includes("--dry-run")),
      true,
      "the second mutation reached the engine",
    );
    // The queue drained: a later mutation runs immediately and succeeds.
    const after = await executeOperation({
      root: dir,
      command: "mutate",
      dryRun: false,
      permission: allowPermission(),
      sessionID: TEST_SESSION_ID,
    });
    assert.equal(after.envelope.ok, true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------- directory option × external_directory

test("directoryInputFrom reads both spellings of the directory option", () => {
  assert.equal(directoryInputFrom({ directory: "/somewhere" }), "/somewhere");
  assert.equal(directoryInputFrom({ dir: "/somewhere" }), "/somewhere");
  // Explicitly empty or non-string values are not a directory.
  assert.equal(directoryInputFrom({ dir: "   " }), undefined);
  assert.equal(directoryInputFrom({ dir: 42 }), undefined);
  assert.equal(directoryInputFrom({ directory: undefined, dir: undefined }), undefined);
  assert.equal(directoryInputFrom(undefined), undefined);
  // The first known key wins.
  assert.equal(directoryInputFrom({ directory: "/first", dir: "/second" }), "/first");
});

const initOutside = async ({ deny }: { deny?: boolean }) => {
  const dir = await loggingProject("sketchbook-plugin-init-dir-", [
    spec({ name: "init", risk: "write", dryRun: true, options: { dir: { type: "string", description: "Install folder" } } }),
  ]);
  const outside = join(await tmpProject("sketchbook-plugin-init-out-"), "fresh");
  const mock = permissionMock(dir);
  mock.deny((action) => deny === true && action === "external_directory");
  return { dir, outside, mock };
};

test("an out-of-root init --dir asserts external_directory through the operation service", async () => {
  resetOperations();
  const { dir, outside, mock } = await initOutside({});
  try {
    const result = await executeOperation({
      root: dir,
      command: "init",
      options: { dir: outside },
      dryRun: false,
      permission: mock.permission,
      sessionID: "test-session",
    });
    assert.equal(result.envelope.ok, true);
    // The external boundary is asserted with the documented pattern.
    const externalCall = mock.calls.find((call) => call.action === "external_directory");
    assert.ok(externalCall, "external_directory is asserted for an out-of-root target");
    assert.equal(externalCall.resource, `${outside}/*`);
    // The in-root run/edit checks now target the new install directory.
    const runCall = mock.calls.find((call) => call.action === "sketchbook.run");
    assert.equal(runCall?.resource, outside);
    const editCall = mock.calls.find((call) => call.action === "edit");
    assert.equal(editCall?.resource, outside);
    // And the engine ran the init once (no dry run: apply was explicit).
    const log = await readLog(dir, "runs.log");
    assert.equal(log.filter((line) => line.startsWith("start init")).length, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true }).catch(() => {});
  }
});

test("denying external_directory blocks an out-of-root init as a typed permission error with zero engine runs", async () => {
  resetOperations();
  const { dir, outside, mock } = await initOutside({ deny: true });
  try {
    const handlers = createSketchbookRpcHandlers({
      root: dir,
      permission: mock.permission,
      sessionID: "test-session",
    });
    await rejectsType(
      handlers.run(
        { command: "init", options: { dir: outside }, dryRun: false },
        {},
      ),
      "sketchbook_permission",
      RPC_ERROR_CODES.permission,
    );
    // The engine never ran init: no start line for the command.
    const log = await readLog(dir, "runs.log");
    assert.equal(
      log.some((line) => line.startsWith("start init")),
      false,
      "a denied external_directory never spawns the engine",
    );
    // The denial is the last check attempted.
    const actions = mock.calls.map((call) => call.action);
    assert.equal(actions[actions.length - 1], "external_directory");
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true }).catch(() => {});
  }
});

test("in-root and subdirectory init targets never assert external_directory", async () => {
  resetOperations();
  const dir = await loggingProject("sketchbook-plugin-init-in-", [
    spec({ name: "init", risk: "write", dryRun: true }),
  ]);
  try {
    const mock = permissionMock(dir);
    for (const target of [dir, join(dir, "fresh-install")]) {
      await executeOperation({
        root: dir,
        command: "init",
        options: { directory: target },
        dryRun: false,
        permission: mock.permission,
        sessionID: "test-session",
      });
    }
    assert.equal(
      mock.calls.some((call) => call.action === "external_directory"),
      false,
      "in-root targets stay internal",
    );
    const log = await readLog(dir, "runs.log");
    assert.equal(log.filter((line) => line.startsWith("start init")).length, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("non-init mutating commands audit outside dir options but keep the location target", async () => {
  resetOperations();
  const dir = await loggingProject("sketchbook-plugin-dir-other-", [
    spec({ dryRun: true, risk: "write" }),
  ]);
  try {
    const mock = permissionMock(dir);
    await executeOperation({
      root: dir,
      command: "mutate",
      options: { dir: "/elsewhere/project" },
      dryRun: false,
      permission: mock.permission,
      sessionID: "test-session",
    });
    // The outside path value is audited on every mutating command.
    const externalCall = mock.calls.find((call) => call.action === "external_directory");
    assert.ok(externalCall, "an out-of-root dir option asserts external_directory");
    assert.equal(externalCall.resource, "/elsewhere/project/*");
    // The run target stays the location.
    const runCall = mock.calls.find((call) => call.action === "sketchbook.run");
    assert.equal(runCall?.resource, dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
