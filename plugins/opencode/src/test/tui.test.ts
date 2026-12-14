import { test } from "node:test";
import assert from "node:assert/strict";
import { setupTui, TUI_COMMAND_IDS } from "../server/tui.js";
import type { SketchbookRpcHandlers } from "../server/rpc.js";
import {
  formatApplyResult,
  formatOperationProgress,
  formatPreviewPlan,
  formatStatusOverview,
} from "../views/operations.js";

/** Records every handler invocation so tests can prove setup runs nothing. */
function fakeHandlers(overrides: Partial<SketchbookRpcHandlers> = {}): {
  handlers: SketchbookRpcHandlers;
  calls: string[];
} {
  const calls: string[] = [];
  const tracked = (name: string, impl: (...args: unknown[]) => Promise<unknown>) =>
    async (...args: unknown[]) => {
      calls.push(name);
      return impl(...args);
    };
  const handlers = {
    capabilities: tracked("capabilities", async () => ({
      protocolVersion: "1.0.0",
      envelopeVersion: 1,
      engine: { name: "@usesketchbook/cli", version: "9.9.9" },
      commands: [
        { name: "init", summary: "Initialize.", dryRun: true, mutates: true },
        {
          name: "tokens",
          summary: "Tokens require a subcommand.",
          dryRun: true,
          mutates: true,
          args: [{ name: "subcommand", required: true, description: "Subcommand" }],
        },
        { name: "generate", summary: "Rebuild.", dryRun: false, mutates: true },
        { name: "status", summary: "Status.", dryRun: false, mutates: false },
      ],
    })),
    run: tracked("run", async () => ({})),
    preview: tracked("preview", async () => ({
      ok: true,
      operationID: "op_preview",
      command: "init",
      dryRun: true,
      envelope: { ok: true, changed: ["sketchbook.config.json"], warnings: [], errors: [] },
      preview: { id: "p1", fingerprint: "abc123", status: "ready" },
    })),
    apply: tracked("apply", async () => ({
      ok: true,
      operationID: "op_preview",
      command: "init",
      envelope: { ok: true, changed: ["sketchbook.config.json"] },
    })),
    cancel: tracked("cancel", async () => ({})),
    status: tracked("status", async () => ({
      ok: true,
      operations: [
        {
          operationID: "op_1",
          command: "init",
          status: "running",
          progressCount: 4,
        },
        {
          operationID: "op_2",
          command: "check",
          status: "completed",
          progressCount: 2,
          finishedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    })),
    ...overrides,
  } as SketchbookRpcHandlers;
  return { handlers, calls };
}

interface DialogLog {
  alerts: { title: string; message: string }[];
  confirms: { title: string; message: string }[];
  selections: { title: string; options: { title: string; value: unknown }[] }[];
  confirmAnswer: boolean | undefined;
  selectAnswer: unknown;
}

function makeTuiContext(handlers?: unknown): { ctx: Record<string, unknown>; dialog: DialogLog; keymapLayers: unknown[] } {
  const dialog: DialogLog = {
    alerts: [],
    confirms: [],
    selections: [],
    confirmAnswer: true,
    selectAnswer: undefined,
  };
  const keymapLayers: unknown[] = [];
  const ctx = {
    location: { directory: "/proj" },
    keymap: {
      layer: (factory: () => unknown) => {
        keymapLayers.push(factory());
      },
    },
    ui: {
      router: { current: () => ({ type: "session", sessionID: "ses_local" }) },
      dialog: {
        alert: async (options: { title: string; message: string }) => {
          dialog.alerts.push(options);
        },
        confirm: async (options: { title: string; message: string }) => {
          dialog.confirms.push(options);
          return dialog.confirmAnswer;
        },
        select: async (options: { title: string; options: { title: string; value: unknown }[] }) => {
          dialog.selections.push(options);
          return dialog.selectAnswer;
        },
      },
    },
    ...(handlers ? { __handlers: handlers } : {}),
  };
  return { ctx, dialog, keymapLayers };
}

test("setupTui registers the status, operations, and apply commands without executing the engine", async () => {
  const { handlers, calls } = fakeHandlers();
  const { ctx, keymapLayers } = makeTuiContext();
  const report = await setupTui(ctx as never, { handlers });

  assert.equal(report.supported, true);
  assert.deepEqual(report.missing, []);
  assert.deepEqual([...report.commands].sort(), Object.values(TUI_COMMAND_IDS).sort());
  assert.equal(keymapLayers.length, 1);

  const layer = keymapLayers[0] as { commands: { id: string; palette: boolean; run: () => void }[] };
  assert.deepEqual(
    layer.commands.map((command) => command.id).sort(),
    Object.values(TUI_COMMAND_IDS).sort(),
  );
  for (const command of layer.commands) {
    assert.equal(command.palette, true);
  }
  // Registration is pure: no RPC method ran during setup.
  assert.equal(calls.length, 0, "TUI setup must not invoke any RPC method");
});

test("the status command shows the overview from capabilities and status", async () => {
  const { handlers, calls } = fakeHandlers();
  const { ctx, dialog, keymapLayers } = makeTuiContext();
  await setupTui(ctx as never, { handlers });
  calls.length = 0;

  const layer = keymapLayers[0] as { commands: { id: string; run: () => void }[] };
  const status = layer.commands.find((command) => command.id === TUI_COMMAND_IDS.status)!;
  status.run();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.ok(calls.includes("capabilities"));
  assert.ok(calls.includes("status"));
  assert.equal(dialog.alerts.length, 1);
  assert.match(dialog.alerts[0]!.title, /Sketchbook — status/);
  assert.match(dialog.alerts[0]!.message, /Engine: @usesketchbook\/cli@9\.9\.9/);
  assert.match(dialog.alerts[0]!.message, /Operations \(2\)/);
  assert.match(dialog.alerts[0]!.message, /Status: running/);
});

test("the operations command lists every operation with its progress", async () => {
  const { handlers } = fakeHandlers();
  const { ctx, dialog, keymapLayers } = makeTuiContext();
  await setupTui(ctx as never, { handlers });

  const layer = keymapLayers[0] as { commands: { id: string; run: () => void }[] };
  const operations = layer.commands.find((command) => command.id === TUI_COMMAND_IDS.operations)!;
  operations.run();
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(dialog.alerts.length, 1);
  assert.match(dialog.alerts[0]!.message, /init · op_1/);
  assert.match(dialog.alerts[0]!.message, /Progress: █{4}·{8} \(4 lines\)/);
  assert.match(dialog.alerts[0]!.message, /check · op_2/);
});

test("the apply flow previews, confirms, and applies", async () => {
  const { handlers, calls } = fakeHandlers();
  const { ctx, dialog, keymapLayers } = makeTuiContext();
  dialog.selectAnswer = "init";
  dialog.confirmAnswer = true;
  await setupTui(ctx as never, { handlers });
  calls.length = 0;

  const layer = keymapLayers[0] as { commands: { id: string; run: () => void }[] };
  const apply = layer.commands.find((command) => command.id === TUI_COMMAND_IDS.apply)!;
  apply.run();
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.deepEqual(calls, ["capabilities", "preview", "apply"]);
  assert.equal(dialog.selections.length, 1);
  // Only commands that can dry-run a change without extra input are offered:
  // the palette has no subcommand or argument prompts.
  assert.deepEqual(dialog.selections[0]!.options.map((option) => option.value), ["init"]);
  assert.match(dialog.confirms[0]!.message, /Fingerprint: abc123/);
  assert.match(dialog.confirms[0]!.message, /nothing was written yet/);
  const final = dialog.alerts.at(-1)!;
  assert.match(final.message, /Applied init \(op_preview\)/);
});

test("discarding the confirmation never applies", async () => {
  const { handlers, calls } = fakeHandlers();
  const { ctx, dialog, keymapLayers } = makeTuiContext();
  dialog.selectAnswer = "init";
  dialog.confirmAnswer = false;
  await setupTui(ctx as never, { handlers });
  calls.length = 0;

  const layer = keymapLayers[0] as { commands: { id: string; run: () => void }[] };
  layer.commands.find((command) => command.id === TUI_COMMAND_IDS.apply)!.run();
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.ok(calls.includes("preview"));
  assert.ok(!calls.includes("apply"), "a discarded preview must not be applied");
  assert.match(dialog.alerts.at(-1)!.message, /nothing was written/);
});

test("the apply flow surfaces preview and apply failures without throwing", async () => {
  const { handlers } = fakeHandlers({
    preview: async () => {
      throw new Error("SKETCHBOOK_PERMISSION_DENIED");
    },
  });
  const { ctx, dialog, keymapLayers } = makeTuiContext();
  dialog.selectAnswer = "init";
  await setupTui(ctx as never, { handlers });

  const layer = keymapLayers[0] as { commands: { id: string; run: () => void }[] };
  layer.commands.find((command) => command.id === TUI_COMMAND_IDS.apply)!.run();
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.match(dialog.alerts.at(-1)!.message, /Preview failed: SKETCHBOOK_PERMISSION_DENIED/);
});

test("setupTui degrades gracefully when the host lacks TUI APIs", async () => {
  const { handlers, calls } = fakeHandlers();
  const report = await setupTui({ location: { directory: "/proj" } } as never, { handlers });

  assert.equal(report.supported, false);
  assert.deepEqual([...report.commands], []);
  assert.deepEqual([...report.missing].sort(), ["keymap.layer", "ui.dialog"]);
  assert.equal(calls.length, 0, "no RPC work when the host has no TUI APIs");

  const partial = await setupTui({ ui: {} } as never, { handlers });
  assert.equal(partial.supported, false);
  assert.ok(partial.missing.includes("ui.dialog"));
});

test("the shared view formatters render the RPC results both surfaces show", () => {
  const overview = formatStatusOverview({
    engine: { name: "@usesketchbook/cli", version: "1.0.0" },
    protocolVersion: "1.0.0",
    envelopeVersion: 1,
    commandCount: 3,
    operations: [
      { operationID: "op_1", command: "init", status: "completed", progressCount: 1 },
    ],
  });
  assert.match(overview.join("\n"), /Engine: @usesketchbook\/cli@1\.0\.0/);
  assert.match(overview.join("\n"), /Commands: 3/);

  const empty = formatStatusOverview({});
  assert.match(empty.join("\n"), /Engine: not detected/);

  const preview = formatPreviewPlan(
    { command: "init", ok: true, changed: ["a"], warnings: ["w1"], errors: [] },
    { fingerprint: "f1" },
  );
  assert.match(preview.join("\n"), /Changed paths: 1/);
  assert.match(preview.join("\n"), /! w1/);

  const applied = formatApplyResult({
    command: "init",
    operationID: "op_1",
    envelope: { changed: ["a", "b"] },
  });
  assert.match(applied.join("\n"), /Changed paths: 2/);

  const failed = formatOperationProgress({
    operationID: "op_9",
    command: "check",
    status: "failed",
    progressCount: 3,
  });
  assert.match(failed.join("\n"), /Status: failed/);
});

/**
 * Waits until `condition()` is true, polling so tests observe completion
 * instead of racing fixed sleeps under load. Fails after `timeoutMs`.
 */
async function waitFor(
  condition: () => boolean,
  timeoutMs = 5_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) {
      throw new Error("timed out waiting for the flow to finish");
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

test("the TUI apply flow asserts the host permission set (engine, run, mutate, edit)", async () => {
  const { rm, writeFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const { makeEngineProject } = await import("./fixtures.js");
  const manifestEnvelope = JSON.stringify(JSON.stringify({
    ok: true,
    command: "capabilities",
    changed: [],
    warnings: [],
    errors: [],
    next: null,
    data: {
      protocolVersion: "1.0.0",
      envelopeVersion: 1,
      engine: { name: "@usesketchbook/cli", version: "0.0.0-test" },
      groups: { project: "Project" },
      commands: [
        {
          name: "mutate",
          group: "project",
          summary: "A mutating test command.",
          usage: "sketchbook mutate",
          args: [],
          options: {},
          examples: [],
          mutates: true,
          dryRun: true,
          risk: "write",
        },
      ],
    },
  }));
  const dir = await makeEngineProject("sketchbook-plugin-tui-perm-");
  await writeFile(
    join(dir, "node_modules/@usesketchbook/cli/harness/cli.mjs"),
    `#!/usr/bin/env node
const [, , command] = process.argv;
if (command === "capabilities") {
  process.stdout.write(${manifestEnvelope});
} else {
  process.stdout.write(JSON.stringify({ ok: true, command, changed: [], warnings: [], errors: [], next: null, data: null }));
}
`,
  );
  try {
    const asserted: Array<{ action: string; resource: string }> = [];
    const permission = {
      assert: async (input: { action: string; resources: string[] }) => {
        asserted.push({ action: input.action, resource: input.resources[0] ?? "" });
      },
    };
    const { ctx, dialog, keymapLayers } = makeTuiContext();
    ctx.location = { directory: dir };
    (ctx as Record<string, unknown>).permission = permission;
    dialog.selectAnswer = "mutate";
    dialog.confirmAnswer = true;

    await setupTui(ctx as never);
    const layer = keymapLayers[0] as { commands: { id: string; run: () => void }[] };
    layer.commands.find((command) => command.id === TUI_COMMAND_IDS.apply)!.run();
    // Every completion path of the flow ends in an alert; wait for it instead
    // of a fixed sleep so the test stays deterministic under CPU load (the
    // flow spawns five engine processes for capabilities, preview, and apply).
    await waitFor(() => dialog.alerts.length >= 1);

    // The preview and the apply both flow through the shared permission set,
    // but only the real write asserts the write actions.
    const actions = asserted.map((call) => call.action);
    assert.ok(actions.includes("sketchbook.engine"), "engine trust is asserted");
    assert.ok(actions.includes("sketchbook.run"), "sketchbook.run is asserted");
    assert.equal(
      actions.filter((action) => action === "sketchbook.mutate").length,
      1,
      "one apply asks sketchbook.mutate once, on the write",
    );
    assert.equal(
      actions.filter((action) => action === "edit").length,
      1,
      "one apply asks edit once, on the write",
    );
    assert.ok(
      asserted.some((call) => call.action === "edit" && call.resource === dir),
      "the built-in edit boundary is asserted on the project root",
    );
    assert.match(dialog.alerts.at(-1)!.message, /Applied mutate/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// The host client's RPC reaches the server plugin's handlers, called with the input only.
function remoteClient(handlers: SketchbookRpcHandlers): {
  rpc: () => unknown;
  inputs: [string, unknown][];
  options: Array<{ signal?: AbortSignal; location?: { directory?: string } } | undefined>;
} {
  const inputs: [string, unknown][] = [];
  const options: Array<{ signal?: AbortSignal; location?: { directory?: string } } | undefined> = [];
  const client = Object.fromEntries(
    Object.entries(handlers).map(([name, handler]) => [
      name,
      (input: unknown, callOptions?: { signal?: AbortSignal; location?: { directory?: string } }) => {
        inputs.push([name, input]);
        options.push(callOptions);
        return (handler as (input: unknown, context: unknown) => Promise<unknown>)(input, {});
      },
    ]),
  );
  return { rpc: () => client, inputs, options };
}

test("with the host client, the apply flow goes through the server plugin's RPC in the open session", async () => {
  const { handlers } = fakeHandlers();
  const client = remoteClient(handlers);
  const { ctx, dialog, keymapLayers } = makeTuiContext();
  Object.assign(ctx, { client, location: { directory: "/work/project" } });
  Object.assign(ctx.ui as object, { router: { current: () => ({ type: "session", sessionID: "ses_open" }) } });
  dialog.selectAnswer = "init";
  dialog.confirmAnswer = true;
  await setupTui(ctx as never);

  const layer = keymapLayers[0] as { commands: { id: string; run: () => void }[] };
  layer.commands.find((command) => command.id === TUI_COMMAND_IDS.apply)!.run();
  await waitFor(() => client.inputs.length === 3);

  assert.deepEqual(client.inputs, [
    ["capabilities", { sessionID: "ses_open" }],
    ["preview", { command: "init", sessionID: "ses_open" }],
    ["apply", { operationID: "p1", sessionID: "ses_open" }],
  ]);
  assert.ok(
    client.options.slice(1).every((option) => option?.signal instanceof AbortSignal),
    "the palette forwards its flow signal to preview and apply",
  );
  assert.ok(
    client.options.every((option) => option?.location?.directory === "/work/project"),
    "every call names the project's location, so a shared background service routes it to this plugin instance",
  );
  assert.match(dialog.alerts.at(-1)!.message, /Applied init/);
});

test("with the host client and no open session, the palette asks for a session and calls nothing", async () => {
  const { handlers } = fakeHandlers();
  const client = remoteClient(handlers);
  const { ctx, dialog, keymapLayers } = makeTuiContext();
  Object.assign(ctx, { client });
  Object.assign(ctx.ui as object, { router: { current: () => ({ type: "home" }) } });
  await setupTui(ctx as never);

  const layer = keymapLayers[0] as { commands: { id: string; run: () => void }[] };
  for (const id of [TUI_COMMAND_IDS.apply, TUI_COMMAND_IDS.status]) {
    layer.commands.find((command) => command.id === id)!.run();
  }
  await waitFor(() => dialog.alerts.length === 2);

  assert.deepEqual(client.inputs, []);
  assert.equal(dialog.alerts.length, 2);
  for (const alert of dialog.alerts) assert.match(alert.message, /Open a session first/);
});

test("without host-client RPC and no open session, the palette still asks and calls nothing", async () => {
  const { handlers, calls } = fakeHandlers();
  const { ctx, dialog, keymapLayers } = makeTuiContext();
  Object.assign(ctx.ui as object, { router: { current: () => ({ type: "home" }) } });
  await setupTui(ctx as never, { handlers });

  const layer = keymapLayers[0] as { commands: { id: string; run: () => void }[] };
  for (const id of [TUI_COMMAND_IDS.status, TUI_COMMAND_IDS.apply]) {
    layer.commands.find((command) => command.id === id)!.run();
  }
  await waitFor(() => dialog.alerts.length === 2);

  assert.deepEqual(calls, [], "no session means no local engine work");
  assert.equal(dialog.alerts.length, 2);
  for (const alert of dialog.alerts) assert.match(alert.message, /Open a session first/);
});
