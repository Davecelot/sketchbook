import type { Plugin } from "@opencode/plugin";
import type { ManifestCommand } from "../shared/manifest.js";
import { operationMutates } from "../shared/manifest.js";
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

/**
 * A pure flag (`--foo`, `-x`) carries no path. `--foo=bar` does: the value
 * after `=` is audited like any other path-like argument, so flag syntax
 * cannot smuggle an out-of-root target past permission targeting.
 */
const pureFlag = (value: string): boolean => /^--?[\w@][\w@-]*$/.test(value);

const pathLike = (value: string): boolean =>
  value.includes("/") || value.includes("\\") || isAbsolute(value) || value === "..";

/**
 * Path-like values among a mutating command's args and string option values
 * that resolve outside the location root. Flag-shaped values are not treated
 * as paths (pure flags are skipped; `--flag=value` audits only the value).
 * Only called for mutating commands: reads stay permissionless.
 */
export function outsideArgTargets(
  root: string,
  input: Record<string, unknown>,
): string[] {
  const values: string[] = [];
  if (Array.isArray(input.args)) {
    for (const arg of input.args) {
      if (typeof arg === "string") values.push(arg);
    }
  }
  const options = input.options;
  if (options && typeof options === "object") {
    for (const value of Object.values(options as Record<string, unknown>)) {
      if (typeof value === "string") values.push(value);
    }
  }
  // The normalized directory option is audited the same way, whatever key
  // carried it.
  const directory = directoryInputFrom(input);
  if (directory) values.push(directory);

  const outside: string[] = [];
  for (const raw of values) {
    let value = raw;
    if (raw.startsWith("-")) {
      const eq = raw.indexOf("=");
      if (eq === -1 || pureFlag(raw)) continue;
      value = raw.slice(eq + 1);
      if (!value.trim()) continue;
    }
    if (!pathLike(value)) continue;
    const resolved = resolve(root, value);
    if (isWithin(root, resolved)) continue;
    if (!outside.includes(resolved)) outside.push(resolved);
  }
  return outside;
}

export function commandPermissions(
  root: string,
  command: ManifestCommand,
  input: Record<string, unknown>,
): CommandPermissions {
  // Nested operations may be safer or riskier than their parent command. Use the
  // selected subcommand first, then the command risk, then the conservative
  // mutation-based default for older manifests.
  const subcommand = typeof input.subcommand === "string"
    ? command.subcommands?.find((s) => s.name === input.subcommand)
    : undefined;
  const risk = subcommand
    ? subcommand.risk ?? (subcommand.mutates ? command.risk ?? "write" : "read")
    : command.risk ?? (command.mutates ? "write" : "read");
  const isDryRun = input.dryRun === true;
  // A dry run does not write, so its mutation checks are not asserted. The real
  // write is checked when it happens; engine/run trust and path boundaries stay
  // on every execution.
  const actions: string[] = [ACTIONS.run];
  if (!isDryRun) {
    if (risk !== "read") actions.push(ACTIONS.mutate);
    if (risk === "delete") actions.push(ACTIONS.delete);
    if (risk === "external-write") actions.push(ACTIONS.external);
    if (risk === "install") actions.push(ACTIONS.install);
    if (risk === "upgrade") actions.push(ACTIONS.upgrade);
    if (risk === "privileged") actions.push(ACTIONS.privileged);
    if (command.name === "init") actions.push(ACTIONS.init);
  }

  // Commands that explicitly say they do not need a project may still receive a directory;
  // init is the exception because it may create the directory itself.
  const requestedDirectory = directoryInputFrom(input);
  const target = command.name === "init" && requestedDirectory
    ? requestedDirectory
    : root;
  const resolvedTarget = resolve(target);

  // Sketchbook tools are not a way around OpenCode's own boundaries. The real
  // write asserts `edit`; targets outside the active location also assert
  // `external_directory` on every execution.
  const mutates = operationMutates(command, typeof input.subcommand === "string" ? input.subcommand : undefined);
  const checks: PermissionCheck[] = actions.map((action) => ({ action, resource: target }));
  if (!isDryRun && risk !== "read" && mutates) checks.push({ action: ACTIONS.edit, resource: resolvedTarget });
  if (!isWithin(root, resolvedTarget)) {
    checks.push({ action: ACTIONS.externalDirectory, resource: `${resolvedTarget}/*` });
  }

  // Mutating commands can smuggle a write target through positional args and
  // option values, not just the directory option. Any path-like value that
  // resolves outside the location asserts `external_directory` exactly like an
  // out-of-root init target.
  // Either a mutating operation or a non-read risk can make an outside path
  // dangerous, so audit either signal rather than trusting one field alone.
  if (mutates || risk !== "read") {
    for (const outside of outsideArgTargets(root, input)) {
      if (checks.some((check) => check.action === ACTIONS.externalDirectory && check.resource.startsWith(outside))) {
        continue;
      }
      checks.push({ action: ACTIONS.externalDirectory, resource: `${outside}/*` });
    }
  }

  return {
    actions,
    resources: [target],
    checks,
    metadata: {
      command: command.name,
      subcommand: input.subcommand,
      mutates,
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
