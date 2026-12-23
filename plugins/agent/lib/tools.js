import { lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join, relative } from "node:path";
import { validateManifest } from "./core/manifest.js";
import { resolveEngine } from "./core/engine.js";
import { runSketchbook } from "./core/runner.js";
import { canonicalRoot, isWithin } from "./core/paths.js";
import { createPreviewRecord, fingerprintOperation, fingerprintText, getPreview, operationIdentity, stableStringify, StalePreviewError, } from "./core/preview.js";
import { commandInputSchema } from "./core/schema.js";
import { AllowlistError, commandForTool, isWriteTool, normalizeCall, READ_BLOCKED_OPTIONS, TOOL_NAMES, } from "./allowlist.js";
const GENERATE_OUTPUTS = [
    "generated/css/tokens.css",
    "generated/css/fonts.css",
    "generated/tokens/component.tokens.json",
    "src/components/*/*.styles.ts",
    "src/index.ts",
    "spec/tokens/interface.json",
];
export const SOURCE_ROOTS = [
    "brand.config.json",
    "harness.config.json",
    "brands",
    "spec/registry.json",
    "spec/tokens/semantic",
    "spec/tokens/foundation",
    "spec/tokens/brand-links.json",
    "spec/tokens/overrides.json",
    "spec/tokens/contrast.json",
    "spec/components",
    "src/components",
];
let cachedManifest;
export async function loadManifest(root) {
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
export function listTools(manifest) {
    return TOOL_NAMES.map((name) => {
        const command = manifest.commands.find((item) => item.name === commandForTool(name));
        const schema = command ? commandInputSchema(command) : { type: "object", properties: {}, additionalProperties: false };
        const blocked = READ_BLOCKED_OPTIONS[commandForTool(name)] ?? [];
        if (schema.properties) {
            for (const option of blocked)
                delete schema.properties[option];
        }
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
export async function callTool(rootInput, name, rawInput) {
    const root = canonicalRoot(rootInput);
    const input = rawInput && typeof rawInput === "object" && !Array.isArray(rawInput)
        ? rawInput
        : {};
    try {
        commandForTool(name);
        const manifest = await loadManifest(root);
        if (isWriteTool(name))
            return await runWrite(root, manifest, name, input);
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
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { content: message, isError: true };
    }
}
async function runWrite(root, manifest, name, input) {
    const confirm = typeof input.confirm === "string" ? input.confirm : undefined;
    if (confirm)
        return applyWrite(root, manifest, name, input, confirm);
    return previewWrite(root, manifest, name, input);
}
async function previewWrite(root, manifest, name, input) {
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
        const identity = operationIdentity({ root, command: "generate", args: call.args, options: call.options }, resolveEngine(root), true);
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
    const identity = operationIdentity({ root, command: call.command.name, args: call.args, options: call.options }, result.engine, true);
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
function identitiesMatch(left, right) {
    return stableStringify(left) === stableStringify(right);
}
async function applyWrite(root, manifest, name, input, confirm) {
    const record = getPreview(confirm);
    if (!record)
        throw new StalePreviewError(`Unknown Sketchbook preview ${confirm}.`);
    if (record.identity.root !== root) {
        throw new StalePreviewError(`Sketchbook preview ${confirm} belongs to ${record.identity.root}.`);
    }
    if (record.status !== "pending") {
        throw new StalePreviewError(`Sketchbook preview ${confirm} is ${record.status}.`);
    }
    record.status = "applying";
    try {
        return await applyLocked(root, manifest, name, input, confirm, record);
    }
    catch (error) {
        if (record.status === "applying")
            record.status = "failed";
        throw error;
    }
}
async function applyLocked(root, manifest, name, input, confirm, record) {
    const command = commandForTool(name);
    if (record.identity.command !== command) {
        record.status = "stale";
        throw new StalePreviewError(`Sketchbook preview ${confirm} is for ${record.identity.command}.`);
    }
    const call = normalizeCall(root, manifest, name, input);
    if (command === "generate") {
        const currentIdentity = operationIdentity({ root, command: call.command.name, args: call.args, options: call.options }, resolveEngine(root), true);
        if (!identitiesMatch(currentIdentity, record.identity)) {
            record.status = "stale";
            throw new StalePreviewError(`Sketchbook preview ${confirm} does not match this confirm call.`);
        }
        const current = fingerprintText(sourceFingerprint(root));
        if (current !== record.fingerprint) {
            record.status = "stale";
            throw new StalePreviewError(`Sketchbook preview ${confirm} is stale: the project changed since it was made.`);
        }
        try {
            const result = await runSketchbook({
                root,
                command: "generate",
                timeoutMs: 300_000,
                maxOutputBytes: 4 * 1024 * 1024,
            });
            record.status = "applied";
            return { content: JSON.stringify(result.envelope, null, 2) };
        }
        catch (error) {
            record.status = "failed";
            throw error;
        }
    }
    const current = await runSketchbook({
        root,
        command: call.command.name,
        args: call.args,
        options: call.options,
        dryRun: true,
        timeoutMs: 300_000,
        maxOutputBytes: 4 * 1024 * 1024,
    });
    const currentIdentity = operationIdentity({ root, command: call.command.name, args: call.args, options: call.options }, current.engine, true);
    if (!identitiesMatch(currentIdentity, record.identity)) {
        record.status = "stale";
        throw new StalePreviewError(`Sketchbook preview ${confirm} does not match this confirm call.`);
    }
    const fingerprint = fingerprintOperation(record.identity, current.envelope);
    if (fingerprint !== record.fingerprint) {
        record.status = "stale";
        throw new StalePreviewError(`Sketchbook preview ${confirm} is stale: the project or command result changed since it was made.`);
    }
    try {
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
    catch (error) {
        record.status = "failed";
        throw error;
    }
}
export function sourceFingerprint(root) {
    const parts = [];
    const visited = new Set();
    for (const rel of SOURCE_ROOTS) {
        collect(root, join(root, rel), parts, visited);
    }
    return parts.sort().join("\n");
}
function collect(root, path, parts, visited) {
    let stat;
    try {
        stat = lstatSync(path);
    }
    catch {
        return;
    }
    let physical;
    try {
        physical = realpathSync(path);
    }
    catch {
        return;
    }
    if (!isWithin(root, physical))
        return;
    if (stat.isFile() || (stat.isSymbolicLink() && lstatSync(physical).isFile())) {
        try {
            parts.push(`${relative(root, path)}:${fingerprintText(readFileSync(physical, "utf8"))}`);
        }
        catch {
            return;
        }
        return;
    }
    if (!stat.isDirectory() && !(stat.isSymbolicLink() && lstatSync(physical).isDirectory()))
        return;
    if (visited.has(physical))
        return;
    visited.add(physical);
    let entries;
    try {
        entries = readdirSync(physical);
    }
    catch {
        return;
    }
    for (const entry of entries) {
        if (entry === "node_modules" || entry.startsWith("."))
            continue;
        collect(root, join(path, entry), parts, visited);
    }
}
export { AllowlistError };
