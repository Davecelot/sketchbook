import { randomUUID } from "node:crypto";
import type { Plugin } from "@opencode/plugin";
import type { Rpc } from "@opencode/plugin/rpc";
import { SketchbookRpc } from "../rpc.js";
import { resolveEngine } from "./engine.js";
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
} as const;

export type RpcErrorName =
  | "sketchbook_operation"
  | "sketchbook_stale_preview"
  | "sketchbook_not_found"
  | "sketchbook_cancelled"
  | "sketchbook_timeout"
  | "sketchbook_output_limit"
  | "sketchbook_permission";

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
    default:
      return "sketchbook_operation";
  }
};

/**
 * Converts any operation-service failure into a typed RPC handler error
 * ({ type, message, data }). Used directly by handlers and by tests.
 */
export function toRpcError(
  error: unknown,
  context: { command?: string; operationID?: string } = {},
): { type: RpcErrorName; message: string; data: RpcErrorData } {
  const code =
    error instanceof OperationError
      ? (error as { code: string }).code
      : error instanceof StalePreviewError
        ? RPC_ERROR_CODES.stalePreview
        : error instanceof RpcMethodError
          ? error.code
          : (error as { code?: string } | null)?.code === RUN_ERROR_CODES.cancelled
            ? RPC_ERROR_CODES.cancelled
            : (error as { code?: string } | null)?.code === RUN_ERROR_CODES.timeout
              ? RPC_ERROR_CODES.timeout
              : (error as { code?: string } | null)?.code === RUN_ERROR_CODES.outputLimit
                ? RPC_ERROR_CODES.outputLimit
                : undefined;
  const message = error instanceof Error ? error.message : String(error);
  const isPermission = /permission|not allowed|denied/i.test(message);
  const name = errorNameFor(code ?? (isPermission ? RPC_ERROR_CODES.permission : ""));
  const command = context.command
    ?? (error instanceof OperationError ? error.command : undefined);
  const data: RpcErrorData = {
    code: code ?? (isPermission ? RPC_ERROR_CODES.permission : "SKETCHBOOK_OPERATION_ERROR"),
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
}

export const RPC_SESSION_ID = "sketchbook-rpc";

interface OperationRunInput {
  command: string;
  subcommand?: string;
  args?: string[];
  options?: Record<string, string | boolean | undefined>;
  dryRun?: boolean;
  operationID?: string;
  timeoutMs?: number;
  maxOutputBytes?: number;
}

type MethodInput<I> = I & { operationID?: string };
type RunMethodInput = MethodInput<OperationRunInput>;

export interface RpcCallContext {
  signal?: AbortSignal;
}

export type SketchbookRpcHandlers = {
  capabilities: (
    input: Record<string, never>,
    context: RpcCallContext,
  ) => Promise<Record<string, unknown>>;
  run: (input: RunMethodInput, context: RpcCallContext) => Promise<Record<string, unknown>>;
  preview: (input: RunMethodInput, context: RpcCallContext) => Promise<Record<string, unknown>>;
  apply: (
    input: { operationID: string },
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
      sessionID: env.sessionID ?? RPC_SESSION_ID,
      timeoutMs: input.timeoutMs,
      maxOutputBytes: input.maxOutputBytes,
    };
    try {
      if (mode === "preview") {
        const record = await previewOperation({ ...operation, signal: entry.controller.signal });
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
    capabilities: async () => {
      try {
        const manifest = await loadCapabilities(env.root, {
          permission: env.permission,
          sessionID: env.sessionID ?? RPC_SESSION_ID,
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
          operationID: input.operationID,
          root: env.root,
          permission: env.permission,
          sessionID: env.sessionID ?? RPC_SESSION_ID,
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
        // state, so the response reflects a terminal status.
        await entry.settled;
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
