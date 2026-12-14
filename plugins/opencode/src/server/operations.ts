import { createHash, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { resolveEngine } from "./engine.js";
import { runSketchbook } from "./runner.js";
import { parseEnvelope } from "../shared/envelope.js";
import {
  operationMutates,
  validateManifest,
  type CapabilitiesManifest,
  type ManifestCommand,
} from "../shared/manifest.js";
import type { Envelope } from "../shared/envelope.js";
import { assertPermission, commandPermissions, directoryInputFrom } from "./permissions.js";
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

/**
 * Fail-closed guard: a mutating command (or a project-local engine, which
 * needs engine trust) cannot run without a host permission context. The code
 * matches the RPC permission surface so classification stays structural.
 */
export class PermissionRequiredError extends Error {
  readonly code = "SKETCHBOOK_PERMISSION_DENIED";
  constructor(message: string) {
    super(message);
  }
}

export class StalePreviewError extends Error {
  readonly code = "SKETCHBOOK_STALE_PREVIEW";
  constructor(message: string) {
    super(message);
  }
}

// Validated manifests are cached per location and engine identity. Rebuilding the
// registry is cheap, but spawning a project-local engine is not.
const capabilityCache = new Map<string, CapabilitiesManifest>();
// Calls made together share one load, so they reach the per-project mutation queue in the order they were made.
const capabilityLoads = new Map<string, Promise<CapabilitiesManifest>>();
const CAPABILITY_CACHE_LIMIT = 32;

const DEFAULT_CAPABILITIES_TIMEOUT_MS = 60_000;
const DEFAULT_CAPABILITIES_MAX_OUTPUT_BYTES = 4 * 1024 * 1024;

export interface LoadCapabilitiesOptions {
  refresh?: boolean;
  permission?: Plugin.Context["permission"];
  sessionID?: string;
  timeoutMs?: number;
  maxOutputBytes?: number;
}

export async function loadCapabilities(
  root: string,
  { refresh = false, permission, sessionID, timeoutMs, maxOutputBytes }: LoadCapabilitiesOptions = {},
): Promise<CapabilitiesManifest> {
  const engine = resolveEngine(root);
  const key = `${resolve(root)}\u0000${engine.path}\u0000${engine.version}`;
  if (!refresh) {
    const cached = capabilityCache.get(key);
    if (cached) return cached;
  }

  // Loading capabilities executes the project-local engine, so it needs explicit
  // engine trust: fail closed when no host permission context is available.
  if (engine.source === "project") {
    if (!permission || !sessionID) {
      throw new PermissionRequiredError(
        "A project-local Sketchbook engine requires a permission context; engine trust could not be asserted.",
      );
    }
    await permission.assert({
      sessionID: sessionID as never,
      action: "sketchbook.engine",
      resources: [engine.path],
      metadata: { root, version: engine.version },
    });
  }

  const pending = capabilityLoads.get(key);
  if (pending) return pending;
  const load = (async () => {
    // Routed through runSketchbook so the capability load is bounded by the same
    // timeout and output budgets as every other engine invocation.
    const { envelope } = await runSketchbook({
      root,
      command: "capabilities",
      timeoutMs: timeoutMs ?? DEFAULT_CAPABILITIES_TIMEOUT_MS,
      maxOutputBytes: maxOutputBytes ?? DEFAULT_CAPABILITIES_MAX_OUTPUT_BYTES,
    });
    const manifest = validateManifest(envelope.data);

    if (capabilityCache.size >= CAPABILITY_CACHE_LIMIT) {
      const oldest = capabilityCache.keys().next().value;
      if (oldest) capabilityCache.delete(oldest);
    }
    capabilityCache.set(key, manifest);
    return manifest;
  })();
  capabilityLoads.set(key, load);
  try {
    return await load;
  } finally {
    if (capabilityLoads.get(key) === load) capabilityLoads.delete(key);
  }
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
    // The subcommand travels separately; as a positional arg the CLI would get it twice.
    if (arg.name === "subcommand" && command.subcommands?.length) continue;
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
  const hasPermissionContext = input.permission !== undefined && input.sessionID !== undefined;
  // Fail closed: executing a project-local engine requires asserted engine
  // trust, and there is no context to assert it with.
  if (engine.source === "project" && !hasPermissionContext) {
    throw new PermissionRequiredError(
      "A project-local Sketchbook engine requires a permission context; engine trust could not be asserted.",
    );
  }
  if (engine.source === "project" && hasPermissionContext) {
    await input.permission!.assert({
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
  const mutates = operationMutates(command, input.subcommand);
  // Mutating operations preview by default so a missing apply flag cannot write.
  const dryRun = command.dryRun && mutates ? (input.dryRun ?? true) : false;
  // Fail closed: an actual write (mutating command, no dry run) requires a
  // host permission context. Previews stay read-only against the engine.
  if (mutates && !dryRun && !hasPermissionContext) {
    throw new PermissionRequiredError(
      `sketchbook ${command.name} mutates the project and requires a permission context.`,
    );
  }
  // A directory-like option (init --dir) moves the permission target; the
  // shared commandPermissions logic decides whether that asserts
  // external_directory.
  const directory = directoryInputFrom(input.options);
  const permissionInput = {
    subcommand: input.subcommand,
    dryRun,
    ...(directory ? { directory } : {}),
    args: input.args ?? [],
    options: input.options ?? {},
  };

  if (hasPermissionContext) {
    await assertPermission(
      input.permission!,
      input.sessionID!,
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

  if (!mutates) return run();

  const key = resolve(input.root);
  const previous = mutationQueues.get(key) ?? Promise.resolve();
  const current = previous.catch(() => {}).then(run);
  // The tail is what stays in the map; it must swallow rejections so a queued
  // operation rejected by a later eviction never leaks an unhandled rejection.
  const tail = current
    .finally(() => {
      if (mutationQueues.get(key) === tail) mutationQueues.delete(key);
    })
    .catch(() => {});
  mutationQueues.set(key, tail);
  return current;
}

export interface OperationIdentity {
  root: string;
  engine: { path: string; version: string };
  command: string;
  subcommand?: string;
  args: string[];
  options: Record<string, string | boolean>;
  dryRun: boolean;
}

export type PreviewStatus = "pending" | "applied" | "stale";

export interface PreviewRecord {
  readonly id: string;
  readonly createdAt: string;
  status: PreviewStatus;
  readonly identity: OperationIdentity;
  readonly fingerprint: string;
  readonly plan: Envelope;
  readonly manifest?: CapabilitiesManifest;
  lock?: Promise<unknown>;
}

const stableValue = (value: unknown): unknown => {
  if (value === undefined) return null;
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, item]) => item !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, stableValue(item)]),
    );
  }
  return value;
};

export function stableStringify(value: unknown): string {
  return JSON.stringify(stableValue(value));
}

export function operationIdentity(
  input: Pick<OperationInput, "root" | "command" | "subcommand" | "args" | "options">,
  engine: ReturnType<typeof resolveEngine>,
  dryRun: boolean,
): OperationIdentity {
  return {
    root: resolve(input.root),
    engine: { path: engine.path, version: engine.version },
    command: input.command,
    ...(input.subcommand ? { subcommand: input.subcommand } : {}),
    args: [...(input.args ?? [])],
    options: Object.fromEntries(
      Object.entries(input.options ?? {})
        .filter(([, value]) => value !== undefined)
        .sort(([a], [b]) => a.localeCompare(b)),
    ) as Record<string, string | boolean>,
    dryRun,
  };
}

export function fingerprintOperation(
  identity: OperationIdentity,
  plan: Envelope,
): string {
  const canonical = stableStringify({
    identity,
    plan: {
      changed: plan.changed,
      warnings: plan.warnings,
      errors: plan.errors,
      next: plan.next,
      data: plan.data,
    },
  });
  return createHash("sha256").update(canonical).digest("hex");
}

// A bounded preview cache shared by all surfaces. Entries are isolated by
// operation ID and validated against the stored location before use.
const previewStore = new Map<string, PreviewRecord>();
let previewStoreLimit = 64;

/**
 * The eviction bound for the preview store. Test-only adjustment hook: the
 * production default keeps previews bounded without configuration.
 */
export function setPreviewStoreLimit(limit: number): void {
  previewStoreLimit = limit;
}

/** Clears every stored preview (tests share the module-global store). */
export function resetPreviewStore(): void {
  previewStore.clear();
}

export function previewStoreLimitValue(): number {
  return previewStoreLimit;
}

function rememberPreview(record: PreviewRecord): void {
  if (previewStore.size >= previewStoreLimit) {
    const oldest = previewStore.keys().next().value;
    if (oldest) previewStore.delete(oldest);
  }
  previewStore.set(record.id, record);
}

export type PreviewInput = Omit<OperationInput, "dryRun">;

export async function previewOperation(input: PreviewInput): Promise<PreviewRecord> {
  const result = await executeOperation({ ...input, dryRun: true });
  const identity = operationIdentity(input, result.engine, true);
  const fingerprint = fingerprintOperation(identity, result.envelope);
  const record: PreviewRecord = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    status: "pending",
    identity,
    fingerprint,
    plan: result.envelope,
    ...(input.manifest ? { manifest: input.manifest } : {}),
  };
  rememberPreview(record);
  return record;
}

export interface ApplyPreviewInput {
  operationID: string;
  root: string;
  permission?: Plugin.Context["permission"];
  sessionID?: string;
  signal?: AbortSignal;
  onLine?: (line: string, source: "stdout" | "stderr") => void;
  timeoutMs?: number;
  maxOutputBytes?: number;
}

export async function applyPreview(input: ApplyPreviewInput): Promise<OperationResult> {
  const record = previewStore.get(input.operationID);
  if (!record) {
    throw new StalePreviewError(`Unknown Sketchbook preview ${input.operationID}.`);
  }
  if (resolve(input.root) !== record.identity.root) {
    throw new StalePreviewError(
      `Sketchbook preview ${input.operationID} belongs to ${record.identity.root}.`,
    );
  }

  const run = async (): Promise<OperationResult> => {
    if (record.status === "applied") {
      throw new StalePreviewError(`Sketchbook preview ${record.id} was already applied.`);
    }
    if (record.status === "stale") {
      throw new StalePreviewError(`Sketchbook preview ${record.id} is stale.`);
    }

    const engine = resolveEngine(record.identity.root);
    if (
      engine.path !== record.identity.engine.path
      || engine.version !== record.identity.engine.version
    ) {
      record.status = "stale";
      throw new StalePreviewError(
        `Sketchbook preview ${record.id} was made with ${record.identity.engine.version}; the active engine is ${engine.version}.`,
      );
    }

    // Re-run the same operation as a preview. If the current plan differs, the
    // stored preview is stale and no apply is attempted.
    const current = await executeOperation({
      root: record.identity.root,
      manifest: record.manifest,
      command: record.identity.command,
      subcommand: record.identity.subcommand,
      args: record.identity.args,
      options: record.identity.options,
      dryRun: true,
      permission: input.permission,
      sessionID: input.sessionID,
      signal: input.signal,
      onLine: input.onLine,
      timeoutMs: input.timeoutMs,
      maxOutputBytes: input.maxOutputBytes,
    });
    const currentFingerprint = fingerprintOperation(
      record.identity,
      current.envelope,
    );
    if (currentFingerprint !== record.fingerprint) {
      record.status = "stale";
      throw new StalePreviewError(
        `Sketchbook preview ${record.id} is stale: the project or command result changed since it was made.`,
      );
    }

    const applied = await executeOperation({
      root: record.identity.root,
      manifest: record.manifest,
      command: record.identity.command,
      subcommand: record.identity.subcommand,
      args: record.identity.args,
      options: record.identity.options,
      dryRun: false,
      permission: input.permission,
      sessionID: input.sessionID,
      signal: input.signal,
      onLine: input.onLine,
      timeoutMs: input.timeoutMs,
      maxOutputBytes: input.maxOutputBytes,
    });
    record.status = "applied";
    return applied;
  };

  const previous = record.lock ?? Promise.resolve();
  const current = previous.catch(() => {}).then(run);
  record.lock = current;
  return current;
}

export function getPreview(operationID: string): PreviewRecord | undefined {
  return previewStore.get(operationID);
}
