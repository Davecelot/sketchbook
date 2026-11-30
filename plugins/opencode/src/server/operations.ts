import { spawnSync } from "node:child_process";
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

export function loadCapabilities(root: string): CapabilitiesManifest {
  const engine = resolveEngine(root);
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
  return validateManifest(envelope.data);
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
  manifest: CapabilitiesManifest;
  command: string;
  subcommand?: string;
  args?: string[];
  options?: Record<string, string | boolean | undefined>;
  dryRun?: boolean;
  signal?: AbortSignal;
  onLine?: (line: string, source: "stdout" | "stderr") => void;
  permission?: Plugin.Context["permission"];
  sessionID?: string;
}

export interface OperationResult {
  engine: ReturnType<typeof resolveEngine>;
  envelope: ReturnType<typeof parseEnvelope>;
  command: ManifestCommand;
}

/**
 * Runs one validated Sketchbook operation.
 *
 * The manifest is supplied by the caller so this function can later be reused by
 * tools, RPC, TUI, and Desktop without re-executing the engine for registration.
 */
export async function executeOperation(input: OperationInput): Promise<OperationResult> {
  const command = findCommand(input.manifest, input.command, input.subcommand);
  const permissionInput = { subcommand: input.subcommand, dryRun: input.dryRun === true };

  if (input.permission && input.sessionID) {
    await assertPermission(
      input.permission,
      input.sessionID,
      commandPermissions(input.root, command, permissionInput),
    );
  }

  const { engine, envelope } = await runSketchbook({
    root: input.root,
    command: command.name,
    subcommand: input.subcommand,
    args: input.args,
    options: input.options,
    dryRun: input.dryRun,
    signal: input.signal,
    onLine: input.onLine,
  });

  return { engine, envelope, command };
}
