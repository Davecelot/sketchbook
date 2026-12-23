import { allowedFlags, findCommand, type CapabilitiesManifest, type ManifestCommand } from "./core/manifest.js";
import { resolveInside } from "./core/paths.js";

export const READ_COMMANDS = [
  "status",
  "doctor",
  "check",
  "list",
  "measure",
  "audit-css",
  "audit-page",
] as const;

export const WRITE_COMMANDS = ["generate", "add"] as const;

export const TOOL_NAMES = [
  "sketchbook_status",
  "sketchbook_doctor",
  "sketchbook_check",
  "sketchbook_list",
  "sketchbook_measure",
  "sketchbook_audit_css",
  "sketchbook_audit_page",
  "sketchbook_generate",
  "sketchbook_add",
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];

export const EXCLUDED_COMMANDS = [
  "approve",
  "remove",
  "upgrade",
  "publish",
  "git",
  "shell",
] as const;

const TOOL_TO_COMMAND: Record<ToolName, string> = {
  sketchbook_status: "status",
  sketchbook_doctor: "doctor",
  sketchbook_check: "check",
  sketchbook_list: "list",
  sketchbook_measure: "measure",
  sketchbook_audit_css: "audit-css",
  sketchbook_audit_page: "audit-page",
  sketchbook_generate: "generate",
  sketchbook_add: "add",
};

export const READ_BLOCKED_OPTIONS: Record<string, readonly string[]> = {
  check: ["fix"],
  measure: ["shots", "propose"],
};

const PATH_KEYS = new Set(["file", "target", "paths", "from", "dir", "directory"]);

export class AllowlistError extends Error {
  readonly code = "SKETCHBOOK_COMMAND_REJECTED";
  constructor(message: string) {
    super(message);
  }
}

export function commandForTool(tool: string): string {
  if (!(TOOL_NAMES as readonly string[]).includes(tool)) {
    throw new AllowlistError(`tool ${tool} is not on the Sketchbook allowlist`);
  }
  return TOOL_TO_COMMAND[tool as ToolName];
}

export function isWriteTool(tool: string): boolean {
  return commandForTool(tool) === "generate" || commandForTool(tool) === "add";
}

export function rejectExcluded(command: string): void {
  const name = command.trim().toLowerCase();
  if ((EXCLUDED_COMMANDS as readonly string[]).includes(name) || name.includes(" ") || name.includes("/") || name.includes("\\")) {
    throw new AllowlistError(`command ${command} is excluded from the Sketchbook agent plugin`);
  }
}

export interface NormalizedCall {
  command: ManifestCommand;
  args: string[];
  options: Record<string, string | boolean | undefined>;
  dryRun: boolean;
}

export function normalizeCall(
  root: string,
  manifest: CapabilitiesManifest,
  tool: string,
  input: Record<string, unknown>,
): NormalizedCall {
  const commandName = commandForTool(tool);
  rejectExcluded(commandName);
  const command = findCommand(manifest, commandName);
  const flags = allowedFlags(command);
  const blocked = new Set(READ_BLOCKED_OPTIONS[commandName] ?? []);
  const options: Record<string, string | boolean | undefined> = {};
  const args: string[] = [];

  for (const arg of command.args) {
    const value = input[arg.name]
      ?? input[arg.name.replaceAll(" ", "")]
      ?? (command.name === "add" ? input.name ?? input.component : undefined);
    if (value === undefined) {
      if (arg.required) throw new AllowlistError(`${tool} requires ${arg.name}`);
      continue;
    }
    const values = Array.isArray(value) ? value.map(String) : [String(value)];
    for (const item of values) {
      const pathArg = PATH_KEYS.has(arg.name) || looksLikePath(item);
      if (!pathArg && item.startsWith("-")) {
        throw new AllowlistError(`${tool} rejects positional argument ${item}`);
      }
      args.push(pathArg ? resolveInside(root, item) : item);
    }
  }

  for (const [key, value] of Object.entries(input)) {
    if (key === "confirm" || key === "previewId" || command.args.some((arg) => arg.name === key || arg.name.replaceAll(" ", "") === key)) {
      continue;
    }
    if (command.name === "add" && (key === "name" || key === "component")) continue;
    if (blocked.has(key)) {
      throw new AllowlistError(`${tool} does not allow --${key}`);
    }
    if (!flags.has(key) && key !== "dryRun") {
      throw new AllowlistError(`${tool} does not allow option ${key}`);
    }
    if (key === "dryRun") continue;
    if (typeof value === "boolean") options[key] = value;
    else if (typeof value === "string") {
      options[key] = PATH_KEYS.has(key) || looksLikePath(value) ? resolveInside(root, value) : value;
    }
  }

  const write = (WRITE_COMMANDS as readonly string[]).includes(commandName);
  let dryRun = false;
  if (commandName === "audit-css") dryRun = true;
  if (write && command.dryRun) dryRun = true;
  if (commandName === "generate") dryRun = false;

  return { command, args, options, dryRun };
}

function looksLikePath(value: string): boolean {
  return value.includes("/") || value.includes("\\") || value === ".." || value.startsWith(".");
}
