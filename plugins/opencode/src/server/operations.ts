import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { resolveEngine } from "./engine.js";
import { runSketchbook } from "./runner.js";
import { parseEnvelope } from "../shared/envelope.js";
import {
  validateManifest,
  type CapabilitiesManifest,
  type ManifestCommand,
} from "../shared/manifest.js";
import { assertPermission, commandPermissions } from "./permissions.js";
import type { Plugin } from "@opencode/plugin";

export class OperationError extends Error {
  readonly code = "SKETCHBOOK_OPERATION_ERROR";
  constructor(
    readonly command: string,
    message: string,
  ) {
    super(message);
  }
}

// Validated manifests are cached per location and engine identity. Rebuilding the
// registry is cheap, but spawning a project-local engine is not.
const capabilityCache = new Map<string, CapabilitiesManifest>();
const CAPABILITY_CACHE_LIMIT = 32;

export interface LoadCapabilitiesOptions {
  refresh?: boolean;
  permission?: Plugin.Context["permission"];
  sessionID?: string;
}

export async function loadCapabilities(
  root: string,
  { refresh = false, permission, sessionID }: LoadCapabilitiesOptions = {},
): Promise<CapabilitiesManifest> {
  const engine = resolveEngine(root);
  const key = `${resolve(root)}\u0000${engine.path}\u0000${engine.version}`;
  if (!refresh) {
    const cached = capabilityCache.get(key);
    if (cached) return cached;
  }

  // Loading capabilities executes the project-local engine, so it needs explicit
  // engine trust. The bundled fallback is the plugin's own reviewed dependency.
  if (engine.source === "project" && permission && sessionID) {
    await permission.assert({
      sessionID: sessionID as never,
      action: "sketchbook.engine",
      resources: [engine.path],
      metadata: { root, version: engine.version },
    });
  }

  const result = spawnSync(
    process.execPath,
    [engine.path, "capabilities", "--json"],
    { cwd: root, shell: false, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  if (result.status !== 0) {
    throw new OperationError(
      "capabilities",
      `sketchbook capabilities failed (${result.status ?? "killed"}): ${result.stderr || result.stdout}`,
    );
  }
  const envelope = parseEnvelope(result.stdout, "capabilities");
  const manifest = validateManifest(envelope.data);

  if (capabilityCache.size >= CAPABILITY_CACHE_LIMIT) {
    const oldest = capabilityCache.keys().next().value;
    if (oldest) capabilityCache.delete(oldest);
  }
  capabilityCache.set(key, manifest);
  return manifest;
}

export function findCommand(
  manifest: CapabilitiesManifest,
  command: string,
  subcommand?: string,
): ManifestCommand {
  const found = manifest.commands.find((c) => c.name === command);
  if (!found) {
    throw new OperationError(command, `Sketchbook engine has no command named ${command}.`);
  }
  if (subcommand && !found.subcommands?.some((s) => s.name === subcommand)) {
    throw new OperationError(
      command,
      `Sketchbook ${command} has no subcommand named ${subcommand}.`,
    );
  }
  return found;
}

export function splitInput(
  input: Record<string, unknown>,
  command: ManifestCommand,
): { args: string[]; options: Record<string, string | boolean | undefined> } {
  const options: Record<string, string | boolean | undefined> = {};
  const args: string[] = [];

  for (const arg of command.args) {
    const value = input[arg.name];
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      args.push(...value.map(String));
    } else {
      args.push(String(value));
    }
  }

  for (const name of Object.keys(command.options)) {
    if (name in input) options[name] = input[name] as string | boolean | undefined;
  }

  return { args, options };
}

export interface OperationInput {
  root: string;
  manifest?: CapabilitiesManifest;
  command: string;
  subcommand?: string;
  args?: string[];
  options?: Record<string, string | boolean | undefined>;
  dryRun?: boolean;
  signal?: AbortSignal;
  onLine?: (line: string, source: "stdout" | "stderr") => void;
  timeoutMs?: number;
  maxOutputBytes?: number;
  permission?: Plugin.Context["permission"];
  sessionID?: string;
}

export interface OperationResult {
  engine: ReturnType<typeof resolveEngine>;
  envelope: ReturnType<typeof parseEnvelope>;
  command: ManifestCommand;
  dryRun: boolean;
}

// One write at a time per resolved project location. Read operations stay concurrent.
const mutationQueues = new Map<string, Promise<unknown>>();

const DEFAULT_OPERATION_TIMEOUT_MS = 300_000;
const DEFAULT_MAX_OUTPUT_BYTES = 4 * 1024 * 1024;

/**
 * Runs one validated Sketchbook operation.
 *
 * The manifest is supplied by the caller so this function can later be reused by
 * tools, RPC, TUI, and Desktop without re-executing the engine for registration.
 */
export async function executeOperation(input: OperationInput): Promise<OperationResult> {
  const engine = resolveEngine(input.root);
  if (engine.source === "project" && input.permission && input.sessionID) {
    await input.permission.assert({
      sessionID: input.sessionID as never,
      action: "sketchbook.engine",
      resources: [engine.path],
      metadata: { root: input.root, version: engine.version },
    });
  }

  const manifest = input.manifest ?? await loadCapabilities(input.root, {
    permission: input.permission,
    sessionID: input.sessionID,
  });
  const command = findCommand(manifest, input.command, input.subcommand);
  if (input.dryRun === true && !command.dryRun) {
    throw new OperationError(
      command.name,
      `sketchbook ${command.name} does not support --dry-run.`,
    );
  }
  // Mutating operations preview by default so a missing apply flag cannot write.
  const dryRun = command.dryRun ? (input.dryRun ?? true) : false;
  const permissionInput = { subcommand: input.subcommand, dryRun };

  if (input.permission && input.sessionID) {
    await assertPermission(
      input.permission,
      input.sessionID,
      commandPermissions(input.root, command, permissionInput),
    );
  }

  const run = async (): Promise<OperationResult> => {
    const { engine, envelope } = await runSketchbook({
      root: input.root,
      command: command.name,
      subcommand: input.subcommand,
      args: input.args,
      options: input.options,
      dryRun,
      signal: input.signal,
      onLine: input.onLine,
      timeoutMs: input.timeoutMs ?? DEFAULT_OPERATION_TIMEOUT_MS,
      maxOutputBytes: input.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES,
    });
    return { engine, envelope, command, dryRun };
  };

  if (!command.mutates) return run();

  const key = resolve(input.root);
  const previous = mutationQueues.get(key) ?? Promise.resolve();
  const current = previous.catch(() => {}).then(run);
  mutationQueues.set(
    key,
    current.finally(() => {
      if (mutationQueues.get(key) === current) mutationQueues.delete(key);
    }),
  );
  return current;
}
