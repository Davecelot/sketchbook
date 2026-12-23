#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { inspectDecisionEdits, inspectDecisionWrite } from "../lib/core/decisions.js";
import { existingRealpath, isWithin } from "../lib/core/paths.js";

const raw = await new Promise((resolveStdin) => {
  let data = "";
  process.stdin.on("data", (chunk) => { data += String(chunk); });
  process.stdin.on("end", () => resolveStdin(data));
});
let input;
try {
  input = JSON.parse(raw || "{}");
} catch {
  process.stderr.write("Blocked: hook input is not valid JSON.\n");
  process.exit(2);
}
if (!input || typeof input !== "object" || Array.isArray(input)) {
  process.stderr.write("Blocked: hook input must be a JSON object.\n");
  process.exit(2);
}
const file = String(input.tool_input?.file_path ?? input.file_path ?? input.path ?? "").replace(/\\/g, "/");
const rawRoot = process.env.CURSOR_PROJECT_DIR || process.env.SKETCHBOOK_ROOT || process.cwd();
let root;
try {
  root = existingRealpath(resolve(rawRoot));
} catch (error) {
  const code = error && typeof error === "object" && "code" in error ? error.code : "";
  if (code !== "ENOENT" && code !== "ENOTDIR") {
    process.stderr.write("Blocked: project root could not be resolved.\n");
    process.exit(2);
  }
  root = resolve(rawRoot);
}
if (!file) process.exit(0);
const target = resolve(root, file);
let physical = target;
try {
  physical = existingRealpath(target);
} catch (error) {
  const code = error && typeof error === "object" && "code" in error ? error.code : "";
  if (code === "ENOENT" || code === "ENOTDIR") process.exit(0);
  process.stderr.write(`Blocked: ${file} could not be resolved.\n`);
  process.exit(2);
}
if (!isWithin(root, physical)) process.exit(0);
if (!physical.replace(/\\/g, "/").toLowerCase().endsWith("spec/decisions/decisions.md")) process.exit(0);
let current = "";
try { current = readFileSync(physical, "utf8"); } catch (error) {
  const code = error && typeof error === "object" && "code" in error ? error.code : "";
  if (code === "ENOENT" || code === "ENOTDIR") process.exit(0);
  process.stderr.write(`Blocked: ${file} could not be read.\n`);
  process.exit(2);
}
const tool = input.tool_input ?? input;
const block = (reason) => {
  process.stderr.write(`Blocked: ${reason} Settled decisions stay settled: add a new SB entry that supersedes it instead.\n`);
  process.exit(2);
};
if (typeof tool.content === "string") {
  const result = inspectDecisionWrite(current, tool.content);
  if (!result.allowed) block(result.reason ?? "this write would change a settled decision.");
} else {
  const edits = tool.edits ?? [{ old_string: tool.old_string, new_string: tool.new_string, oldString: tool.oldString, newString: tool.newString }];
  const result = inspectDecisionEdits(current, edits.map((edit) => ({
    oldString: edit.oldString ?? edit.old_string,
    newString: edit.newString ?? edit.new_string,
  })));
  if (!result.allowed) block(result.reason ?? "this edit would change a settled decision.");
}
