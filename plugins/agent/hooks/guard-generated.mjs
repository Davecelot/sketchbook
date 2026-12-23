#!/usr/bin/env node
import { inspectProtectedPath } from "../lib/core/guards.js";

const input = JSON.parse(await new Promise((resolve) => {
  let data = "";
  process.stdin.on("data", (chunk) => { data += String(chunk); });
  process.stdin.on("end", () => resolve(data || "{}"));
}));
const file = String(input.tool_input?.file_path ?? input.file_path ?? input.path ?? "").replace(/\\/g, "/");
const root = process.env.CURSOR_PROJECT_DIR || process.env.SKETCHBOOK_ROOT || process.cwd();
if (!file) process.exit(0);
const result = inspectProtectedPath(root, file);
if (result.protected) {
  process.stderr.write(`Blocked: ${file} is an output (${result.pattern}). Rebuild it with sketchbook generate.\n`);
  process.exit(2);
}
