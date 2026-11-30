import { Tool } from "@opencode/plugin/effect";
import type { Plugin } from "@opencode/plugin";
import { inspectProtectedPath } from "./guards.js";

const FILE_TOOLS = new Set(["edit", "write", "patch"]);
const FILE_PATH_KEYS = ["file_path", "filePath", "path"] as const;

export function filePathFromToolInput(input: unknown): string | undefined {
  if (!input || typeof input !== "object") return undefined;
  const record = input as Record<string, unknown>;
  for (const key of FILE_PATH_KEYS) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return undefined;
}

export async function setupGuardHooks(ctx: Plugin.Context): Promise<() => Promise<void>> {
  const root = ctx.location.directory;
  const registration = await ctx.tool.hook("execute.before", (event) => {
    if (!FILE_TOOLS.has(event.tool)) return;
    const target = filePathFromToolInput(event.input);
    if (!target) return;
    const inspected = inspectProtectedPath(root, target);
    if (!inspected.protected) return;
    throw new Tool.Error({
      message: `${target} is generated output (${inspected.pattern}). Change the Sketchbook source and rebuild instead.`,
      metadata: { path: target, pattern: inspected.pattern },
    });
  });
  return async () => {
    await registration.dispose();
  };
}
