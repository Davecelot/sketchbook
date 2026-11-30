import { spawn } from "node:child_process";
import { resolveEngine, type ResolvedEngine } from "./engine.js";
import { resolveNodeExecutable } from "./node.js";
import { parseEnvelope, type Envelope } from "../shared/envelope.js";

export interface RunOptions {
  root: string;
  command: string;
  subcommand?: string;
  args?: string[];
  options?: Record<string, string | boolean | undefined>;
  dryRun?: boolean;
  signal?: AbortSignal;
  onLine?: (line: string, source: "stdout" | "stderr") => void;
  timeoutMs?: number;
  maxOutputBytes?: number;
}

export interface RunResult {
  engine: ResolvedEngine;
  envelope: Envelope;
}

// Typed codes let RPC, tools, and TUI classify failures without matching on
// error text. Messages are kept stable for tests and human readers.
export const RUN_ERROR_CODES = {
  cancelled: "SKETCHBOOK_CANCELLED",
  timeout: "SKETCHBOOK_TIMEOUT",
  outputLimit: "SKETCHBOOK_OUTPUT_LIMIT",
} as const;

export interface RunError extends Error {
  readonly code?: (typeof RUN_ERROR_CODES)[keyof typeof RUN_ERROR_CODES];
}

const runError = (code: RunError["code"], message: string): RunError => {
  const error: RunError = new Error(message);
  if (code) (error as { code?: RunError["code"] }).code = code;
  return error;
};

/** Grace period between SIGTERM and SIGKILL when stopping the engine. */
export const KILL_GRACE_MS = 2_000;

export async function runSketchbook(options: RunOptions): Promise<RunResult> {
  if (options.signal?.aborted) {
    throw runError(RUN_ERROR_CODES.cancelled, `sketchbook ${options.command} aborted before it could start`);
  }
  const engine = resolveEngine(options.root);
  const argv = buildArgv(options.command, options.subcommand, options.args, options.options, options.dryRun);

  return new Promise((resolve, reject) => {
    let settled = false;
    let stdout = "";
    let stderr = "";
    let outputBytes = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (fn: () => void): void => {
      if (settled) return;
      settled = true;
      cleanupTimer();
      options.signal?.removeEventListener("abort", abort);
      fn();
    };

    const clearEscalation = (): void => {
      if (killEscalation !== undefined) {
        clearTimeout(killEscalation);
        killEscalation = undefined;
      }
    };

    const cleanupTimer = (): void => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
    };

    const child = spawn(resolveNodeExecutable(), [engine.path, ...argv], {
      cwd: options.root,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      // On POSIX this gives the CLI its own process group so cancellation can
      // stop descendants such as check subprocesses.
      detached: process.platform !== "win32",
    });

    let killEscalation: ReturnType<typeof setTimeout> | undefined;

    const escalateKill = (): void => {
      if (child.pid && process.platform !== "win32") {
        try {
          process.kill(-child.pid, "SIGKILL");
          return;
        } catch {
          // Fall through to the direct-child kill.
        }
      }
      child.kill("SIGKILL");
    };

    const killTree = (): void => {
      if (child.pid && process.platform !== "win32") {
        try {
          process.kill(-child.pid, "SIGTERM");
        } catch {
          // Fall through to the direct-child kill.
          child.kill("SIGTERM");
        }
      } else {
        child.kill("SIGTERM");
      }
      // Engines that ignore or handle SIGTERM get one short grace period
      // before SIGKILL so cancellation can never hang the host.
      killEscalation ??= setTimeout(escalateKill, KILL_GRACE_MS);
    };

    const abort = () => {
      cleanupTimer();
      killTree();
    };
    options.signal?.addEventListener("abort", abort);

    if (options.timeoutMs !== undefined) {
      timer = setTimeout(() => {
        abort();
        finish(() =>
          reject(
            runError(
              RUN_ERROR_CODES.timeout,
              `sketchbook ${options.command} timed out after ${options.timeoutMs}ms`,
            ),
          ),
        );
      }, options.timeoutMs);
    }

    const record = (text: string, source: "stdout" | "stderr"): void => {
      if (options.maxOutputBytes !== undefined) {
        outputBytes += Buffer.byteLength(text, "utf8");
        if (outputBytes > options.maxOutputBytes) {
          abort();
          finish(() =>
            reject(
              runError(
                RUN_ERROR_CODES.outputLimit,
                `sketchbook ${options.command} output exceeded ${options.maxOutputBytes} bytes`,
              ),
            ),
          );
          return;
        }
      }
      if (source === "stdout") stdout += text;
      else stderr += text;
      for (const line of text.split("\n")) {
        if (line) options.onLine?.(line, source);
      }
    };

    child.stdout?.on("data", (chunk: Buffer) => record(chunk.toString("utf8"), "stdout"));
    child.stderr?.on("data", (chunk: Buffer) => record(chunk.toString("utf8"), "stderr"));

    child.on("error", (err: Error) => {
      clearEscalation();
      finish(() => reject(err));
    });

    child.on("close", (code: number | null) => {
      clearEscalation();
      // The CLI uses 0 for success, 1 for failure, and 2 for success with flags
      // such as retained overrides. Treat 2 as a parseable success outcome.
      finish(() => {
        if (code !== 0 && code !== 2) {
          reject(
            runError(
              options.signal?.aborted ? RUN_ERROR_CODES.cancelled : undefined,
              `sketchbook ${options.command} failed (${code ?? "killed"}): ${stderr || stdout}`,
            ),
          );
          return;
        }
        try {
          const envelope = parseEnvelope(stdout, options.command);
          resolve({ engine, envelope });
        } catch (err) {
          reject(err);
        }
      });
    });
  });
}

function buildArgv(
  command: string,
  subcommand: string | undefined,
  args: string[] = [],
  options: Record<string, string | boolean | undefined> = {},
  dryRun?: boolean,
): string[] {
  const argv = [command];
  if (subcommand) argv.push(subcommand);
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined) continue;
    const flag = `--${key}`;
    if (value === true) {
      argv.push(flag);
    } else if (value !== false) {
      argv.push(flag, String(value));
    }
  }
  argv.push(...args);
  if (dryRun) argv.push("--dry-run");
  argv.push("--json");
  return argv;
}
