import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { validateManifest, type CapabilitiesManifest } from "./core/manifest.js";
import { resolveEngine } from "./core/engine.js";
import { runSketchbook } from "./core/runner.js";
import { canonicalRoot } from "./core/paths.js";
import {
  createPreviewRecord,
  fingerprintOperation,
  fingerprintText,
  getPreview,
  operationIdentity,
  StalePreviewError,
} from "./core/preview.js";
import { commandInputSchema } from "./core/schema.js";
import {
  AllowlistError,
  commandForTool,
  isWriteTool,
  normalizeCall,
  TOOL_NAMES,
} from "./allowlist.js";

const GENERATE_OUTPUTS = [
  "generated/css/tokens.css",
  "generated/css/fonts.css",
  "generated/tokens/component.tokens.json",
  "src/components/*/*.styles.ts",
  "src/index.ts",
  "spec/tokens/interface.json",
];

const SOURCE_ROOTS = [
  "brand.config.json",
  "harness.config.json",
  "spec/tokens/semantic",
  "spec/tokens/brand-links.json",
  "spec/components",
  "src/components",
];

export interface ToolResult {
  content: string;
  isError?: boolean;
}

let cachedManifest: { root: string; version: string; manifest: CapabilitiesManifest } | undefined;

export async function loadManifest(root: string): Promise<CapabilitiesManifest> {
  const engine = resolveEngine(root);
  if (cachedManifest && cachedManifest.root === root && cachedManifest.version === engine.version) {
    return cachedManifest.manifest;
  }
  const { envelope } = await runSketchbook({
    root,
    command: "capabilities",
    timeoutMs: 60_000,
    maxOutputBytes: 4 * 1024 * 1024,
  });
  const manifest = validateManifest(envelope.data);
  cachedManifest = { root, version: engine.version, manifest };
  return manifest;
}

export function listTools(manifest: CapabilitiesManifest) {
  return TOOL_NAMES.map((name) => {
    const command = manifest.commands.find((item) => item.name === commandForTool(name));
    const schema = command ? commandInputSchema(command) : { type: "object", properties: {}, additionalProperties: false };
    if (isWriteTool(name)) {
      schema.properties = {
        ...(schema.properties ?? {}),
        confirm: { type: "string", description: "Preview id from the dry-run step. Required to apply a write." },
      };
    }
    return {
      name,
      description: command?.summary ?? name,
      inputSchema: schema,
    };
  });
}

export async function callTool(rootInput: string, name: string, rawInput: unknown): Promise<ToolResult> {
  const root = canonicalRoot(rootInput);
  const input = rawInput && typeof rawInput === "object" && !Array.isArray(rawInput)
    ? rawInput as Record<string, unknown>
    : {};
  try {
    commandForTool(name);
    const manifest = await loadManifest(root);
    if (isWriteTool(name)) return await runWrite(root, manifest, name, input);
    const call = normalizeCall(root, manifest, name, input);
    const result = await runSketchbook({
      root,
      command: call.command.name,
      args: call.args,
      options: call.options,
      dryRun: call.dryRun,
      timeoutMs: 300_000,
      maxOutputBytes: 4 * 1024 * 1024,
    });
    return { content: JSON.stringify(result.envelope, null, 2) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { content: message, isError: true };
  }
}

async function runWrite(
  root: string,
  manifest: CapabilitiesManifest,
  name: string,
  input: Record<string, unknown>,
): Promise<ToolResult> {
  const confirm = typeof input.confirm === "string" ? input.confirm : undefined;
  if (confirm) return applyWrite(root, manifest, name, input, confirm);
  return previewWrite(root, manifest, name, input);
}

async function previewWrite(
  root: string,
  manifest: CapabilitiesManifest,
  name: string,
  input: Record<string, unknown>,
): Promise<ToolResult> {
  const call = normalizeCall(root, manifest, name, input);
  if (call.command.name === "generate") {
    const fingerprint = fingerprintText(sourceFingerprint(root));
    const plan = {
      ok: true,
      command: "generate",
      changed: GENERATE_OUTPUTS,
      warnings: [],
      errors: [],
      next: "Call sketchbook_generate again with confirm set to the preview id.",
      data: { dryRun: true, outputs: GENERATE_OUTPUTS },
    };
    const identity = operationIdentity({ root, command: "generate", args: [], options: {} }, resolveEngine(root), true);
    const record = createPreviewRecord(identity, plan, fingerprint);
    return {
      content: JSON.stringify({
        previewId: record.id,
        confirm: record.id,
        dryRun: true,
        plan,
      }, null, 2),
    };
  }

  const result = await runSketchbook({
    root,
    command: call.command.name,
    args: call.args,
    options: call.options,
    dryRun: true,
    timeoutMs: 300_000,
    maxOutputBytes: 4 * 1024 * 1024,
  });
  const identity = operationIdentity(
    { root, command: call.command.name, args: call.args, options: call.options },
    result.engine,
    true,
  );
  const record = createPreviewRecord(identity, result.envelope);
  return {
    content: JSON.stringify({
      previewId: record.id,
      confirm: record.id,
      dryRun: true,
      plan: result.envelope,
    }, null, 2),
  };
}

async function applyWrite(
  root: string,
  manifest: CapabilitiesManifest,
  name: string,
  input: Record<string, unknown>,
  confirm: string,
): Promise<ToolResult> {
  const record = getPreview(confirm);
  if (!record) throw new StalePreviewError(`Unknown Sketchbook preview ${confirm}.`);
  if (record.identity.root !== root) {
    throw new StalePreviewError(`Sketchbook preview ${confirm} belongs to ${record.identity.root}.`);
  }
  if (record.status !== "pending") {
    throw new StalePreviewError(`Sketchbook preview ${confirm} is ${record.status}.`);
  }
  const command = commandForTool(name);
  if (record.identity.command !== command) {
    throw new StalePreviewError(`Sketchbook preview ${confirm} is for ${record.identity.command}.`);
  }

  if (command === "generate") {
    const current = fingerprintText(sourceFingerprint(root));
    if (current !== record.fingerprint) {
      record.status = "stale";
      throw new StalePreviewError(`Sketchbook preview ${confirm} is stale: the project changed since it was made.`);
    }
    const result = await runSketchbook({
      root,
      command: "generate",
      timeoutMs: 300_000,
      maxOutputBytes: 4 * 1024 * 1024,
    });
    record.status = "applied";
    return { content: JSON.stringify(result.envelope, null, 2) };
  }

  const call = normalizeCall(root, manifest, name, input);
  const current = await runSketchbook({
    root,
    command: call.command.name,
    args: call.args,
    options: call.options,
    dryRun: true,
    timeoutMs: 300_000,
    maxOutputBytes: 4 * 1024 * 1024,
  });
  const fingerprint = fingerprintOperation(record.identity, current.envelope);
  if (fingerprint !== record.fingerprint) {
    record.status = "stale";
    throw new StalePreviewError(`Sketchbook preview ${confirm} is stale: the project or command result changed since it was made.`);
  }
  const applied = await runSketchbook({
    root,
    command: call.command.name,
    args: call.args,
    options: call.options,
    dryRun: false,
    timeoutMs: 300_000,
    maxOutputBytes: 4 * 1024 * 1024,
  });
  record.status = "applied";
  return { content: JSON.stringify(applied.envelope, null, 2) };
}

function sourceFingerprint(root: string): string {
  const parts: string[] = [];
  for (const rel of SOURCE_ROOTS) {
    collect(root, join(root, rel), parts);
  }
  return parts.sort().join("\n");
}

function collect(root: string, path: string, parts: string[]): void {
  let stat;
  try {
    stat = statSync(path);
  } catch {
    return;
  }
  if (stat.isFile()) {
    parts.push(`${relative(root, path)}:${fingerprintText(readFileSync(path, "utf8"))}`);
    return;
  }
  if (!stat.isDirectory()) return;
  for (const entry of readdirSync(path)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    collect(root, join(path, entry), parts);
  }
}

export { AllowlistError };
