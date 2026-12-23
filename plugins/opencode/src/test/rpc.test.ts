import { test } from "node:test";
import assert from "node:assert/strict";
import { rm, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  CANCEL_AWAIT_CAP_MS,
  RPC_ERROR_CODES,
  RpcMethodError,
  createSketchbookRpcHandlers,
  getOperation,
  resetOperations,
  settledWithinCap,
  setupRpc,
  toRpcError,
} from "../server/rpc.js";
import type { SketchbookRpcHandlers } from "../server/rpc.js";
import { makeEngineProject, allowPermission, STUB_ENGINE_VERSION } from "./fixtures.js";
import { SketchbookRpc } from "../rpc.js";
import { CliError } from "../shared/envelope.js";
import { CompatibilityError } from "../shared/manifest.js";
import { PermissionRequiredError } from "../server/operations.js";

const capabilitiesEnvelope = `${JSON.stringify(
  JSON.stringify({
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
      commands: [
        {
          name: "mutate",
          group: "project",
          summary: "A mutating test command.",
          usage: "sketchbook mutate",
          args: [{ name: "target", required: true, description: "Target" }],
          options: { yes: { type: "boolean", description: "Confirm" } },
          examples: [],
          mutates: true,
          dryRun: true,
          risk: "write",
        },
      ],
    },
  }),
)}`;

const echoProject = async () => {
  const dir = await makeEngineProject("sketchbook-plugin-rpc-");
  await writeFile(
    join(dir, "node_modules/@usesketchbook/cli/harness/cli.mjs"),
    `#!/usr/bin/env node
const [, , command, ...rest] = process.argv;
if (command === "capabilities") {
  process.stdout.write(${capabilitiesEnvelope});
} else {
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
}
`,
  );
  return dir;
};

// An engine that reports every invocation to runs.log, prints five progress
// lines on stderr (stdout stays a parseable JSON envelope), serves the
// capabilities manifest, and optionally pauses before finishing.
const observableProject = async ({ delayMs = 0 } = {}) => {
  const dir = await makeEngineProject("sketchbook-plugin-rpc-obs-");
  await writeFile(
    join(dir, "node_modules/@usesketchbook/cli/harness/cli.mjs"),
    `#!/usr/bin/env node
import { appendFileSync } from "node:fs";
import { join } from "node:path";
const [, , command, ...rest] = process.argv;
appendFileSync(join(process.cwd(), "runs.log"), command + "\\n");
if (command === "capabilities") {
  process.stdout.write(${capabilitiesEnvelope});
} else {
  if (${delayMs}) await new Promise((resolve) => setTimeout(resolve, ${delayMs}));
  for (let i = 1; i <= 5; i++) {
    process.stderr.write("line-" + i + "\\n");
  }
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
}
`,
  );
  return dir;
};

interface Collected {
  progress: Array<Record<string, unknown>>;
  operation: Array<Record<string, unknown>>;
}

const envFor = (
  root: string,
  permission?: Parameters<typeof createSketchbookRpcHandlers>[0]["permission"],
): { env: Parameters<typeof createSketchbookRpcHandlers>[0]; events: Collected } => {
  const events: Collected = { progress: [], operation: [] };
  return {
    env: {
      root,
      // Fail-closed operations need a permission context; permissive by
      // default, denial-focused tests pass their own mock.
      permission: permission ?? allowPermission(),
      emit: (name, data) => {
        (events[name] as Array<Record<string, unknown>>).push({ ...data });
      },
    },
    events,
  };
};

const rejectsType = (
  promise: Promise<unknown>,
  type: string,
  code?: string,
): Promise<{ type: string; message: string; data: { code: string; message: string } }> =>
  assert.rejects(promise, (error: { type?: string; data?: { code?: string } }) => {
    assert.equal(error.type, type);
    if (code) assert.equal(error.data?.code, code);
    return true;
  }) as never;

test("the RPC definition exposes the full method and event surface", () => {
  const names = Object.keys(SketchbookRpc.methods).sort();
  assert.deepEqual(names, ["apply", "cancel", "capabilities", "preview", "run", "status"]);
  assert.deepEqual(Object.keys(SketchbookRpc.events).sort(), ["operation", "progress"]);
  for (const method of Object.values(SketchbookRpc.methods)) {
    assert.ok(method.errors, "every Sketchbook method declares its typed errors");
    assert.ok(Object.keys(method.errors).every((name) => name.startsWith("sketchbook_")));
  }
});

test("setupRpc registers the surface without executing the engine", async () => {
  const dir = await observableProject();
  try {
    resetOperations();
    const registered: Array<unknown> = [];
    const ctx = {
      location: { directory: dir },
      permission: undefined,
      rpc: {
        register: async (definition: unknown, handlers: unknown) => {
          registered.push(definition, handlers);
          return {
            events: { emit: async () => {} },
            dispose: async () => {},
          };
        },
      },
    } as never as Parameters<typeof setupRpc>[0];
    await setupRpc(ctx);

    assert.equal(registered.length, 2);
    const [definition, handlers] = registered as [
      typeof SketchbookRpc,
      SketchbookRpcHandlers,
    ];
    assert.equal(definition.id, "sketchbook");
    assert.equal(Object.keys(definition.methods).length, 6);
    // Nothing ran: no engine invocation and no tracked operation.
    assert.equal(Object.keys(handlers).length, 6);
    const ran = await readFile(join(dir, "runs.log"), "utf8").then(
      () => true,
      () => false,
    );
    assert.equal(ran, false, "plugin setup must not execute the engine");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("run executes an operation and reports the envelope", async () => {
  resetOperations();
  const dir = await echoProject();
  try {
    const { env, events } = envFor(dir);
    const handlers = createSketchbookRpcHandlers(env);
    // Dry-run-capable mutations preview by default.
    const previewed = await handlers.run(
      { command: "mutate", args: ["target"], options: { yes: true } },
      {},
    );
    assert.equal(previewed.ok, true);
    assert.equal(previewed.dryRun, true);
    assert.equal(typeof previewed.operationID, "string");
    assert.equal(events.operation.at(-1)?.status, "completed");

    // An explicit dryRun: false applies.
    const applied = await handlers.run(
      { command: "mutate", args: ["target"], dryRun: false },
      {},
    );
    assert.equal(applied.dryRun, false);
    assert.equal((applied.envelope as { data: string[] }).data.includes("target"), true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("capabilities loads the manifest and validates its shape", async () => {
  resetOperations();
  const dir = await echoProject();
  try {
    const { env } = envFor(dir);
    const handlers = createSketchbookRpcHandlers(env);
    const output = await handlers.capabilities({}, {});
    assert.equal(output.protocolVersion, "1.0.0");
    assert.equal(output.envelopeVersion, 1);
    assert.ok(Array.isArray(output.commands));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("preview creates a stable, applyable preview and apply reports the applied plan", async () => {
  resetOperations();
  const dir = await echoProject();
  try {
    const { env } = envFor(dir);
    const handlers = createSketchbookRpcHandlers(env);
    const preview = await handlers.preview(
      { command: "mutate", args: ["target"], options: { yes: true } },
      {},
    );
    assert.equal(preview.dryRun, true);
    assert.equal((preview.preview as { status: string }).status, "pending");

    const again = await handlers.preview(
      { command: "mutate", args: ["target"], options: { yes: true } },
      {},
    );
    // Envelope stability: identical operations serialize identically apart
    // from their operation IDs.
    const strip = (value: Record<string, unknown>) =>
      JSON.stringify({
        ...value,
        operationID: undefined,
        engine: undefined,
        preview: { ...(value.preview as object), id: undefined },
      });
    assert.equal(strip(preview), strip(again));
    assert.equal(
      (preview.preview as { fingerprint: string }).fingerprint,
      (again.preview as { fingerprint: string }).fingerprint,
    );

    const applied = await handlers.apply(
      { operationID: (preview.preview as { id: string }).id },
      {},
    );
    assert.equal(applied.ok, true);
    assert.equal(applied.dryRun, undefined);

    // The operationID a preview returns applies its preview too.
    const third = await handlers.preview(
      { command: "mutate", args: ["target"], options: { yes: true } },
      {},
    );
    const byOperation = await handlers.apply({ operationID: third.operationID as string }, {});
    assert.equal(byOperation.ok, true);
    assert.equal(byOperation.operationID, third.operationID);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("run emits progress events with strictly increasing sequences in order", async () => {
  resetOperations();
  const dir = await observableProject();
  try {
    const { env, events } = envFor(dir);
    const handlers = createSketchbookRpcHandlers(env);
    const output = await handlers.run({ command: "mutate", args: ["t"] }, {});
    const progress = events.progress.filter(
      (event) => event.operationID === output.operationID,
    );
    // Five stderr progress lines plus the final stdout envelope line.
    assert.equal(progress.length, 6);
    progress.forEach((event, index) => {
      assert.equal(event.sequence, index + 1, "sequences are 1..n in emission order");
      if (index < 5) {
        assert.equal(event.line, `line-${index + 1}`);
        assert.equal(event.source, "stderr");
      } else {
        assert.equal(event.source, "stdout");
      }
    });
    assert.deepEqual(
      progress.map((event) => event.sequence),
      [...progress.map((event) => event.sequence)].sort((a, b) => (a as number) - (b as number)),
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("cancel stops a running operation and reports the cancelled state", async () => {
  resetOperations();
  const dir = await observableProject({ delayMs: 500 });
  try {
    const { env, events } = envFor(dir);
    const handlers = createSketchbookRpcHandlers(env);
    const running = handlers.run({ command: "mutate", args: ["t"], timeoutMs: 10_000 }, {});
    // Give the child process time to start.
    await new Promise((resolve) => setTimeout(resolve, 100));
    const status = await handlers.status({}, {});
    const runningEntry = (status.operations as Array<{ status: string; operationID: string }>)[0];
    assert.ok(runningEntry, "the running operation is tracked");
    assert.equal(runningEntry.status, "running");

    const cancelled = await handlers.cancel(
      { operationID: runningEntry.operationID },
      {},
    );
    assert.equal(cancelled.cancelled, true);
    assert.equal(cancelled.status, "cancelled");
    await rejectsType(running, "sketchbook_cancelled", RPC_ERROR_CODES.cancelled);
    assert.equal(getOperation(runningEntry.operationID)?.status, "cancelled");
    assert.equal(events.operation.at(-1)?.status, "cancelled");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("cancel on an unknown operation is a typed not-found error", async () => {
  resetOperations();
  const dir = await echoProject();
  try {
    const { env } = envFor(dir);
    const handlers = createSketchbookRpcHandlers(env);
    await rejectsType(
      handlers.cancel({ operationID: "nope" }, {}),
      "sketchbook_not_found",
      RPC_ERROR_CODES.notFound,
    );
    await rejectsType(
      handlers.status({ operationID: "nope" }, {}),
      "sketchbook_not_found",
      RPC_ERROR_CODES.notFound,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("cancel on a finished operation reports it without cancelling", async () => {
  resetOperations();
  const dir = await echoProject();
  try {
    const { env } = envFor(dir);
    const handlers = createSketchbookRpcHandlers(env);
    const output = await handlers.run({ command: "mutate", args: ["t"] }, {});
    const result = await handlers.cancel({ operationID: output.operationID as string }, {});
    assert.equal(result.cancelled, false);
    assert.equal(result.status, "completed");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("cancelling before the engine starts is a typed cancellation", async () => {
  resetOperations();
  const dir = await observableProject();
  try {
    const { env } = envFor(dir);
    const handlers = createSketchbookRpcHandlers(env);
    // A pre-aborted call signal must propagate before the engine spawns.
    const controller = new AbortController();
    controller.abort();
    const abortSignal = controller.signal;
    await rejectsType(
      handlers.run({ command: "mutate", args: ["t"] }, { signal: abortSignal }),
      "sketchbook_cancelled",
      RPC_ERROR_CODES.cancelled,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("unknown commands and subcommands produce typed operation errors", async () => {
  resetOperations();
  const dir = await echoProject();
  try {
    const { env } = envFor(dir);
    const handlers = createSketchbookRpcHandlers(env);
    await rejectsType(
      handlers.run({ command: "missing" }, {}),
      "sketchbook_operation",
      "SKETCHBOOK_OPERATION_ERROR",
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("timeouts and output limits map to typed errors", async () => {
  resetOperations();
  const slow = await observableProject({ delayMs: 500 });
  const loud = await echoProject();
  try {
    const slowHandlers = createSketchbookRpcHandlers(envFor(slow).env);
    await rejectsType(
      slowHandlers.run(
        { command: "mutate", args: ["t"], timeoutMs: 50 },
        {},
      ),
      "sketchbook_timeout",
      RPC_ERROR_CODES.timeout,
    );

    const loudHandlers = createSketchbookRpcHandlers(envFor(loud).env);
    await rejectsType(
      loudHandlers.run(
        { command: "mutate", args: ["t"], maxOutputBytes: 8 },
        {},
      ),
      "sketchbook_output_limit",
      RPC_ERROR_CODES.outputLimit,
    );
  } finally {
    await rm(slow, { recursive: true, force: true });
    await rm(loud, { recursive: true, force: true });
  }
});

test("stale previews apply with a typed stale-preview error and no write", async () => {
  resetOperations();
  const dir = await echoProject();
  try {
    const { env } = envFor(dir);
    const handlers = createSketchbookRpcHandlers(env);
    await rejectsType(
      handlers.apply({ operationID: "never-created" }, {}),
      "sketchbook_stale_preview",
      RPC_ERROR_CODES.stalePreview,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("permission denials surface as typed permission errors", async () => {
  resetOperations();
  const dir = await echoProject();
  try {
    const permission = {
      assert: async () => {
        throw new Error("sketchbook.run denied by policy");
      },
    } as unknown as Parameters<typeof createSketchbookRpcHandlers>[0]["permission"];
    const { env } = envFor(dir, permission);
    const handlers = createSketchbookRpcHandlers(env);
    await rejectsType(
      handlers.run({ command: "mutate", args: ["t"] }, {}),
      "sketchbook_permission",
      RPC_ERROR_CODES.permission,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("failed engines produce typed operation errors with the engine message", async () => {
  resetOperations();
  const dir = await makeEngineProject("sketchbook-plugin-rpc-fail-");
  await writeFile(
    join(dir, "node_modules/@usesketchbook/cli/harness/cli.mjs"),
    `#!/usr/bin/env node
process.stderr.write("engine exploded\\n");
process.exitCode = 1;
`,
  );
  try {
    const { env } = envFor(dir);
    const handlers = createSketchbookRpcHandlers(env);
    await assert.rejects(
      handlers.run({ command: "mutate", args: ["t"] }, {}),
      (error: { type: string; message: string; data: { code: string } }) => {
        assert.equal(error.type, "sketchbook_operation");
        assert.equal(error.data.code, "SKETCHBOOK_OPERATION_ERROR");
        assert.match(error.message, /engine exploded/);
        return true;
      },
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("RpcMethodError carries the SKETCHBOOK_* code it reports", () => {
  const error = new RpcMethodError(RPC_ERROR_CODES.notFound, "nope");
  assert.equal(error.code, RPC_ERROR_CODES.notFound);
  assert.match(error.message, /nope/);
});

// ------------------------------------------------------ bounded cancel await

test("settledWithinCap rejects with typed cancelled when the run never settles", async () => {
  const never = new Promise<void>(() => {});
  await assert.rejects(
    settledWithinCap(never, 20, "op_hang"),
    (error: RpcMethodError) => {
      assert.equal(error.code, RPC_ERROR_CODES.cancelled);
      assert.match(error.message, /op_hang/);
      return true;
    },
  );
  // A settled promise resolves through the cap unchanged.
  assert.equal(await settledWithinCap(Promise.resolve("done"), 20, "op_ok"), "done");
  // The production default is generous but bounded.
  assert.ok(CANCEL_AWAIT_CAP_MS >= 1_000);
});

test("cancel rejects with typed cancelled after the cap when the engine ignores SIGTERM", async () => {
  resetOperations();
  const dir = await makeEngineProject("sketchbook-plugin-rpc-hang-", {
    ignoreSigterm: true,
    delayMs: 5_000,
  });
  try {
    const { env } = envFor(dir);
    const handlers = createSketchbookRpcHandlers({ ...env, cancelAwaitCapMs: 100 });
    const running = handlers.run({ command: "capabilities" }, {});
    running.catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 100));
    const status = await handlers.status({}, {});
    const entry = (status.operations as Array<{ status: string; operationID: string }>)[0]!;
    assert.equal(entry.status, "running");

    const startedAt = Date.now();
    await rejectsType(
      handlers.cancel({ operationID: entry.operationID }, {}),
      "sketchbook_cancelled",
      RPC_ERROR_CODES.cancelled,
    );
    assert.ok(Date.now() - startedAt < 2_000, "cancel did not wait for the SIGKILL grace");
    await new Promise((resolve) => setTimeout(resolve, 2_500));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------ typed error mapping

test("an envelope session ID is authoritative over a caller's session input", async () => {
  resetOperations();
  const dir = await echoProject();
  try {
    const sessions = new Set<string>();
    const permission = {
      assert: async (request: { sessionID: string }) => { sessions.add(request.sessionID); },
    } as unknown as Parameters<typeof createSketchbookRpcHandlers>[0]["permission"];
    const handlers = createSketchbookRpcHandlers({
      ...envFor(dir).env,
      permission,
      sessionID: "ses_host",
    });
    await handlers.capabilities({ sessionID: "ses_caller" }, {});
    const preview = await handlers.preview(
      { command: "mutate", args: ["target"], sessionID: "ses_caller" },
      {},
    );
    await handlers.apply({ operationID: (preview.preview as { id: string }).id }, {});
    assert.deepEqual([...sessions], ["ses_host"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("toRpcError maps CliError and CompatibilityError to distinct typed codes", () => {
  const cli = toRpcError(new CliError("mutate", 1, "engine stderr", "engine failed"), {
    command: "mutate",
  });
  assert.equal(cli.type, "sketchbook_cli_error");
  assert.equal(cli.data.code, RPC_ERROR_CODES.cli);
  assert.equal(cli.data.command, "mutate");

  const compat = toRpcError(new CompatibilityError("manifest has duplicate command mutate"));
  assert.equal(compat.type, "sketchbook_incompatible_manifest");
  assert.equal(compat.data.code, RPC_ERROR_CODES.incompatibleManifest);
  // Messages are passed through unchanged.
  assert.match(compat.message, /duplicate command/);
});

test("toRpcError classifies permission failures structurally, not by message text", () => {
  // A typed SKETCHBOOK_PERMISSION_DENIED code classifies even though the
  // message contains no deny words.
  const structural = toRpcError(
    new PermissionRequiredError("no host permission context available"),
  );
  assert.equal(structural.type, "sketchbook_permission");
  assert.equal(structural.data.code, RPC_ERROR_CODES.permission);

  // Plain host denials with no code still fall back to the message regex.
  const legacy = toRpcError(new Error("sketchbook.run denied by policy"));
  assert.equal(legacy.type, "sketchbook_permission");
  assert.equal(legacy.data.code, RPC_ERROR_CODES.permission);

  // A generic failure with no code and no deny words stays an operation error.
  const plain = toRpcError(new Error("something else went wrong"));
  assert.equal(plain.type, "sketchbook_operation");
  assert.equal(plain.data.code, "SKETCHBOOK_OPERATION_ERROR");
});

test("a caller's session ID reaches every permission ask of capabilities, preview and apply", async () => {
  resetOperations();
  const dir = await echoProject();
  try {
    const sessions = new Set<string>();
    const permission = {
      assert: async (request: { sessionID: string }) => { sessions.add(request.sessionID); },
    } as unknown as Parameters<typeof createSketchbookRpcHandlers>[0]["permission"];
    const handlers = createSketchbookRpcHandlers(envFor(dir, permission).env);
    await handlers.capabilities({ sessionID: "ses_tui" }, {});
    const preview = await handlers.preview({ command: "mutate", args: ["target"], sessionID: "ses_tui" }, {});
    await handlers.apply({ operationID: (preview.preview as { id: string }).id, sessionID: "ses_tui" }, {});
    assert.deepEqual([...sessions], ["ses_tui"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
