#!/usr/bin/env node
import { resolve } from "node:path";
import { inspectProtectedPath } from "../lib/core/guards.js";
import { existingRealpath } from "../lib/core/paths.js";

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
  if (code !== "ENOENT" && code !== "ENOTDIR") {
    process.stderr.write(`Blocked: ${file} could not be resolved.\n`);
    process.exit(2);
  }
}
const result = inspectProtectedPath(root, physical);
if (result.protected) {
  process.stderr.write(`Blocked: ${file} is an output (${result.pattern}). Rebuild it with sketchbook generate.\n`);
  process.exit(2);
}
