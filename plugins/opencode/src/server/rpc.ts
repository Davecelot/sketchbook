import { randomUUID } from "node:crypto";
import type { Plugin } from "@opencode/plugin";
import { SketchbookRpc } from "../rpc.js";
import { resolveEngine } from "./engine.js";
import { CliError } from "../shared/envelope.js";
import { CompatibilityError } from "../shared/manifest.js";
import {
  OperationError,
  StalePreviewError,
  applyPreview,
  executeOperation,
  loadCapabilities,
  previewOperation,
} from "./operations.js";
import { RUN_ERROR_CODES } from "./runner.js";

/**
 * Typed RPC error. The `code` extends the SKETCHBOOK_* convention and maps to
 * one of the named errors in the SketchbookRpc definition, so clients never
 * have to parse message text.
 */
export class RpcMethodError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly details: { command?: string; operationID?: string } = {},
  ) {
    super(message);
  }
}

export const RPC_ERROR_CODES = {
  stalePreview: "SKETCHBOOK_STALE_PREVIEW",
  notFound: "SKETCHBOOK_NOT_FOUND",
  cancelled: "SKETCHBOOK_CANCELLED",
  timeout: "SKETCHBOOK_TIMEOUT",
  outputLimit: "SKETCHBOOK_OUTPUT_LIMIT",
  permission: "SKETCHBOOK_PERMISSION_DENIED",
  cli: "SKETCHBOOK_CLI_ERROR",
  incompatibleManifest: "SKETCHBOOK_INCOMPATIBLE_MANIFEST",
} as const;

export type RpcErrorName =
  | "sketchbook_operation"
  | "sketchbook_stale_preview"
  | "sketchbook_not_found"
  | "sketchbook_cancelled"
  | "sketchbook_timeout"
  | "sketchbook_output_limit"
  | "sketchbook_permission"
  | "sketchbook_cli_error"
  | "sketchbook_incompatible_manifest";

export interface RpcErrorData {
  code: string;
  message: string;
  command?: string;
  operationID?: string;
}

const errorNameFor = (code: string): RpcErrorName => {
  switch (code) {
    case RPC_ERROR_CODES.stalePreview:
      return "sketchbook_stale_preview";
    case RPC_ERROR_CODES.notFound:
      return "sketchbook_not_found";
    case RPC_ERROR_CODES.cancelled:
      return "sketchbook_cancelled";
    case RPC_ERROR_CODES.timeout:
      return "sketchbook_timeout";
    case RPC_ERROR_CODES.outputLimit:
      return "sketchbook_output_limit";
    case RPC_ERROR_CODES.permission:
      return "sketchbook_permission";
    case RPC_ERROR_CODES.cli:
      return "sketchbook_cli_error";
    case RPC_ERROR_CODES.incompatibleManifest:
      return "sketchbook_incompatible_manifest";
    default:
      return "sketchbook_operation";
  }
};

/**
 * Structural error classification: a known error type or SKETCHBOOK_* code
 * wins over message matching. The message regex is only a last resort for
 * host permission denials, which arrive as plain errors with no code.
 */
const structuralErrorCode = (error: unknown): string | undefined => {
  if (error instanceof OperationError) return error.code;
  if (error instanceof StalePreviewError) return RPC_ERROR_CODES.stalePreview;
  if (error instanceof RpcMethodError) return error.code;
  if (error instanceof CliError) return RPC_ERROR_CODES.cli;
  if (error instanceof CompatibilityError) return RPC_ERROR_CODES.incompatibleManifest;
  const code = (error as { code?: string } | null)?.code;
  if (code === RUN_ERROR_CODES.cancelled) return RPC_ERROR_CODES.cancelled;
  if (code === RUN_ERROR_CODES.timeout) return RPC_ERROR_CODES.timeout;
  if (code === RUN_ERROR_CODES.outputLimit) return RPC_ERROR_CODES.outputLimit;
  if (typeof code === "string" && code.startsWith("SKETCHBOOK_")) return code;
  return undefined;
};

/**
 * Converts any operation-service failure into a typed RPC handler error
 * ({ type, message, data }). Used directly by handlers and by tests.
 */
export function toRpcError(
  error: unknown,
  context: { command?: string; operationID?: string } = {},
): { type: RpcErrorName; message: string; data: RpcErrorData } {
  const code = structuralErrorCode(error);
  const message = error instanceof Error ? error.message : String(error);
  // Permission denials classify structurally when they carry a
  // SKETCHBOOK_PERMISSION* code; the regex only covers host denials thrown as
  // plain errors with no typed code.
  const isPermission =
    code !== undefined
      ? code === RPC_ERROR_CODES.permission
      : /permission|not allowed|denied/i.test(message);
  const resolvedCode = code ?? (isPermission ? RPC_ERROR_CODES.permission : undefined);
  const name = errorNameFor(resolvedCode ?? "");
  const command = context.command
    ?? (error instanceof OperationError ? error.command : undefined);
  const data: RpcErrorData = {
    code: resolvedCode ?? "SKETCHBOOK_OPERATION_ERROR",
    message,
    ...(command ? { command } : {}),
    ...(context.operationID ? { operationID: context.operationID } : {}),
  };
  return { type: name, message, data };
}

export type OperationStatus = "running" | "completed" | "cancelled" | "failed";

export interface OperationEntry {
  readonly operationID: string;
  readonly command: string;
  status: OperationStatus;
  readonly startedAt: string;
  finishedAt?: string;
  readonly controller: AbortController;
  readonly progress: Array<{ sequence: number; source: "stdout" | "stderr"; line: string }>;
  /** Resolves when the operation settles, so cancel can await a terminal state. */
  readonly settled: Promise<void>;
  /** @internal resolves `settled`; called by the run/preview handlers. */
  readonly settle: () => void;
  /** The preview a completed preview operation stored, so apply can take either id. */
  previewID?: string;
}

// Bounded registry shared by run/cancel/status. Finished operations stay
// listed for status queries until evicted by the oldest-entry rule.
const operations = new Map<string, OperationEntry>();
const OPERATION_REGISTRY_LIMIT = 256;

function rememberOperation(entry: OperationEntry): void {
  if (operations.size >= OPERATION_REGISTRY_LIMIT) {
    const oldest = operations.keys().next().value;
    if (oldest) operations.delete(oldest);
  }
  operations.set(entry.operationID, entry);
}

export function getOperation(operationID: string): OperationEntry | undefined {
  return operations.get(operationID);
}

export function resetOperations(): void {
  operations.clear();
}

export interface RpcEnvelope {
  root: string;
  permission?: Plugin.Context["permission"];
  /**
   * Session attribution for permission checks. RPC calls run outside a tool
   * session, so a stable plugin-scoped identity is used unless the host
   * provides one.
   */
  sessionID?: string;
  /** Emits a SketchbookRpc event; the host registration forwards to the bus. */
  emit?: (event: "progress" | "operation", data: Record<string, unknown>) => void;
  /**
   * How long `cancel` waits for the engine run to observe the abort before
   * rejecting with SKETCHBOOK_CANCELLED (tests use a small value).
   */
  cancelAwaitCapMs?: number;
}

export const RPC_SESSION_ID = "sketchbook-rpc";

/** Cap on how long `cancel` waits for a terminal status after aborting. */
export const CANCEL_AWAIT_CAP_MS = 5_000;

/**
 * Waits for `settled`, but never longer than `capMs`: an engine that survives
 * cancellation cannot hang the host. On timeout it rejects with a typed
 * SKETCHBOOK_CANCELLED error even though the process has not exited.
 */
export async function settledWithinCap<T>(
  settled: Promise<T>,
  capMs: number,
  operationID: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      settled,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new RpcMethodError(
                RPC_ERROR_CODES.cancelled,
                `Sketchbook operation ${operationID} did not settle within ${capMs}ms of cancellation.`,
                { operationID },
              ),
            ),
          capMs,
        );
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

interface OperationRunInput {
  command: string;
  subcommand?: string;
  args?: string[];
  options?: Record<string, string | boolean | undefined>;
  dryRun?: boolean;
  operationID?: string;
  timeoutMs?: number;
  maxOutputBytes?: number;
  sessionID?: string;
}

type MethodInput<I> = I & { operationID?: string };
type RunMethodInput = MethodInput<OperationRunInput>;

export interface RpcCallContext {
  signal?: AbortSignal;
}

export type SketchbookRpcHandlers = {
  capabilities: (
    input: { sessionID?: string },
    context: RpcCallContext,
  ) => Promise<Record<string, unknown>>;
  run: (input: RunMethodInput, context: RpcCallContext) => Promise<Record<string, unknown>>;
  preview: (input: RunMethodInput, context: RpcCallContext) => Promise<Record<string, unknown>>;
  apply: (
    input: { operationID: string; sessionID?: string },
    context: RpcCallContext,
  ) => Promise<Record<string, unknown>>;
  cancel: (
    input: { operationID: string },
    context: RpcCallContext,
  ) => Promise<Record<string, unknown>>;
  status: (
    input: { operationID?: string },
    context: RpcCallContext,
  ) => Promise<Record<string, unknown>>;
};

/**
 * Builds the RPC method handlers over the shared operation service. Pure with
 * respect to the engine: nothing executes until a method is invoked, so plugin
 * setup stays free of engine runs. `signal` from the RPC call context is
 * chained onto the operation's own AbortController for cancellation
 * propagation.
 */
export function createSketchbookRpcHandlers(env: RpcEnvelope): SketchbookRpcHandlers {
  const chainSignal = (entry: OperationEntry, callSignal?: AbortSignal): void => {
    if (!callSignal) return;
    if (callSignal.aborted) {
      entry.controller.abort();
      return;
    }
    callSignal.addEventListener("abort", () => entry.controller.abort(), { once: true });
  };

  const track = (input: { command: string; operationID?: string }): OperationEntry => {
    let resolveSettled!: () => void;
    const settled = new Promise<void>((r) => {
      resolveSettled = r;
    });
    const entry: OperationEntry = {
      operationID: input.operationID || randomUUID(),
      command: input.command,
      status: "running",
      startedAt: new Date().toISOString(),
      controller: new AbortController(),
      progress: [],
      settled,
      settle: resolveSettled,
    };
    rememberOperation(entry);
    return entry;
  };

  const onProgress = (entry: OperationEntry) => (line: string, source: "stdout" | "stderr") => {
    const sequence = entry.progress.length + 1;
    entry.progress.push({ sequence, source, line });
    env.emit?.("progress", {
      operationID: entry.operationID,
      command: entry.command,
      sequence,
      source,
      line,
    });
  };

  const setStatus = (entry: OperationEntry, status: OperationStatus): void => {
    if (entry.status !== "running") return;
    entry.status = status;
    entry.finishedAt = new Date().toISOString();
    entry.settle();
    env.emit?.("operation", {
      operationID: entry.operationID,
      command: entry.command,
      status,
    });
  };

  const execute = async (
    entry: OperationEntry,
    input: OperationRunInput,
    context: RpcCallContext,
    mode: "run" | "preview",
  ): Promise<Record<string, unknown>> => {
    chainSignal(entry, context.signal);
    const operation = {
      root: env.root,
      command: input.command,
      ...(input.subcommand ? { subcommand: input.subcommand } : {}),
      args: input.args,
      options: input.options,
      signal: entry.controller.signal,
      onLine: onProgress(entry),
      permission: env.permission,
      sessionID: env.sessionID ?? input.sessionID ?? RPC_SESSION_ID,
      timeoutMs: input.timeoutMs,
      maxOutputBytes: input.maxOutputBytes,
    };
    try {
      if (mode === "preview") {
        const record = await previewOperation({ ...operation, signal: entry.controller.signal });
        entry.previewID = record.id;
        setStatus(entry, "completed");
        const engine = resolveEngine(env.root);
        return {
          ok: record.plan.ok,
          operationID: entry.operationID,
          command: record.identity.command,
          dryRun: true,
          envelope: record.plan,
          engine,
          preview: { id: record.id, fingerprint: record.fingerprint, status: record.status },
        };
      }
      const result = await executeOperation({
        ...operation,
        dryRun: input.dryRun,
        signal: entry.controller.signal,
      });
      setStatus(entry, "completed");
      return {
        ok: result.envelope.ok,
        operationID: entry.operationID,
        command: result.command.name,
        dryRun: result.dryRun,
        envelope: result.envelope,
        engine: result.engine,
      };
    } catch (error) {
      const aborted = entry.controller.signal.aborted;
      setStatus(entry, aborted ? "cancelled" : "failed");
      throw toRpcError(error, { command: input.command, operationID: entry.operationID });
    }
  };

  return {
    capabilities: async (input) => {
      try {
        const manifest = await loadCapabilities(env.root, {
          permission: env.permission,
          sessionID: env.sessionID ?? input?.sessionID ?? RPC_SESSION_ID,
        });
        return {
          protocolVersion: manifest.protocolVersion,
          envelopeVersion: manifest.envelopeVersion,
          engine: manifest.engine,
          commands: manifest.commands,
        };
      } catch (error) {
        throw toRpcError(error, { command: "capabilities" });
      }
    },

    run: (input, context) =>
      execute(
        track({ command: input.command, operationID: input.operationID }),
        input,
        context,
        "run",
      ),

    preview: (input, context) =>
      execute(
        track({ command: input.command, operationID: input.operationID }),
        input,
        context,
        "preview",
      ),

    apply: async (input, context) => {
      try {
        const result = await applyPreview({
          operationID: getOperation(input.operationID)?.previewID ?? input.operationID,
          root: env.root,
          permission: env.permission,
          sessionID: env.sessionID ?? input.sessionID ?? RPC_SESSION_ID,
          signal: context.signal,
        });
        return {
          ok: result.envelope.ok,
          operationID: input.operationID,
          command: result.command.name,
          envelope: result.envelope,
          engine: result.engine,
        };
      } catch (error) {
        throw toRpcError(error, { operationID: input.operationID });
      }
    },

    cancel: async (input) => {
      const entry = getOperation(input.operationID);
      if (!entry) {
        throw toRpcError(
          new RpcMethodError(
            RPC_ERROR_CODES.notFound,
            `Unknown Sketchbook operation ${input.operationID}.`,
            { operationID: input.operationID },
          ),
          { operationID: input.operationID },
        );
      }
      if (entry.status === "running") {
        entry.controller.abort();
        // Wait for the run handler to observe the abort and record the final
        // state, so the response reflects a terminal status. The wait is
        // bounded: an engine that ignores SIGTERM cannot hang the host.
        try {
          await settledWithinCap(
            entry.settled,
            env.cancelAwaitCapMs ?? CANCEL_AWAIT_CAP_MS,
            entry.operationID,
          );
        } catch (error) {
          throw toRpcError(error, { operationID: entry.operationID });
        }
        return {
          ok: true,
          operationID: entry.operationID,
          cancelled: true,
          status: entry.status,
        };
      }
      return {
        ok: true,
        operationID: entry.operationID,
        cancelled: false,
        status: entry.status,
      };
    },

    status: async (input) => {
      if (input.operationID !== undefined) {
        const entry = getOperation(input.operationID);
        if (!entry) {
          throw toRpcError(
            new RpcMethodError(
              RPC_ERROR_CODES.notFound,
              `Unknown Sketchbook operation ${input.operationID}.`,
              { operationID: input.operationID },
            ),
            { operationID: input.operationID },
          );
        }
        return { ok: true, operations: [serializeOperation(entry)] };
      }
      return {
        ok: true,
        operations: [...operations.values()].map(serializeOperation),
      };
    },
  };
}

function serializeOperation(entry: OperationEntry): Record<string, unknown> {
  return {
    operationID: entry.operationID,
    command: entry.command,
    status: entry.status,
    startedAt: entry.startedAt,
    ...(entry.finishedAt ? { finishedAt: entry.finishedAt } : {}),
    progressCount: entry.progress.length,
  };
}

/**
 * Registers the full Sketchbook RPC surface with the host. Registration itself
 * performs no engine execution: the manifest is only loaded when the
 * `capabilities` method is invoked, and the bundled baseline is never needed
 * here because method inputs are hand-written schemas.
 */
export async function setupRpc(ctx: Plugin.Context): Promise<void> {
  const env: RpcEnvelope = {
    root: ctx.location.directory,
    permission: ctx.permission,
  };
  const handlers = createSketchbookRpcHandlers(env);
  await ctx.rpc.register(SketchbookRpc, handlers as never);
}

export type SketchbookRpcDefinition = typeof SketchbookRpc;
