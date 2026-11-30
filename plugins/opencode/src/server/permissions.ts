import type { Plugin } from "@opencode/plugin";
import type { ManifestCommand } from "../shared/manifest.js";
import { isAbsolute, relative, resolve } from "node:path";

export const ACTIONS = {
  run: "sketchbook.run",
  mutate: "sketchbook.mutate",
  delete: "sketchbook.delete",
  external: "sketchbook.external",
  install: "sketchbook.install",
  upgrade: "sketchbook.upgrade",
  privileged: "sketchbook.privileged",
  init: "sketchbook.init",
  edit: "edit",
  externalDirectory: "external_directory",
} as const;

export interface PermissionCheck {
  action: string;
  resource: string;
}

export interface CommandPermissions {
  actions: string[];
  resources: string[];
  checks: PermissionCheck[];
  metadata: Record<string, unknown>;
}

export function isWithin(root: string, target: string): boolean {
  const rel = relative(resolve(root), resolve(target));
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

/**
 * Option keys that may carry an operation's target directory. The CLI spells
 * it `--dir`; manifests and callers may use either name.
 */
const DIRECTORY_INPUT_KEYS = ["directory", "dir"] as const;

/** The directory-like option in a normalized operation input, if any. */
export function directoryInputFrom(
  input: Record<string, unknown> | undefined,
): string | undefined {
  if (!input) return undefined;
  for (const key of DIRECTORY_INPUT_KEYS) {
    const value = input[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return undefined;
}

export function commandPermissions(
  root: string,
  command: ManifestCommand,
  input: Record<string, unknown>,
): CommandPermissions {
  const actions: string[] = [ACTIONS.run];
  // Nested operations may be safer or riskier than their parent command. Use the
  // selected subcommand first, then the command risk, then the conservative
  // mutation-based default for older manifests.
  const subcommand = typeof input.subcommand === "string"
    ? command.subcommands?.find((s) => s.name === input.subcommand)
    : undefined;
  const risk = subcommand?.risk
    ?? command.risk
    ?? (command.mutates ? "write" : "read");
  if (risk !== "read") actions.push(ACTIONS.mutate);
  if (risk === "delete") actions.push(ACTIONS.delete);
  if (risk === "external-write") actions.push(ACTIONS.external);
  if (risk === "install") actions.push(ACTIONS.install);
  if (risk === "upgrade") actions.push(ACTIONS.upgrade);
  if (risk === "privileged") actions.push(ACTIONS.privileged);
  if (command.name === "init") actions.push(ACTIONS.init);

  // Commands that explicitly say they do not need a project may still receive a directory;
  // init is the exception because it may create the directory itself.
  const requestedDirectory = directoryInputFrom(input);
  const target = command.name === "init" && requestedDirectory
    ? requestedDirectory
    : root;
  const resolvedTarget = resolve(target);

  // Sketchbook tools are not a way around OpenCode's own boundaries. File
  // mutations still assert `edit`, and targets outside the active location also
  // assert `external_directory`.
  const checks: PermissionCheck[] = actions.map((action) => ({ action, resource: target }));
  if (risk !== "read") checks.push({ action: ACTIONS.edit, resource: resolvedTarget });
  if (!isWithin(root, resolvedTarget)) {
    checks.push({ action: ACTIONS.externalDirectory, resource: `${resolvedTarget}/*` });
  }

  return {
    actions,
    resources: [target],
    checks,
    metadata: {
      command: command.name,
      subcommand: input.subcommand,
      mutates: command.mutates,
      risk,
      dryRun: input.dryRun === true,
    },
  };
}

export async function assertPermission(
  permission: Plugin.Context["permission"],
  sessionID: string,
  perm: CommandPermissions,
): Promise<void> {
  for (const check of perm.checks) {
    await permission.assert({
      sessionID: sessionID as never,
      action: check.action,
      resources: [check.resource],
      metadata: perm.metadata,
    });
  }
}
