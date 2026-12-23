#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { inspectDecisionEdits, inspectDecisionWrite } from "../lib/core/decisions.js";

const input = JSON.parse(await new Promise((resolve) => {
  let data = "";
  process.stdin.on("data", (chunk) => { data += String(chunk); });
  process.stdin.on("end", () => resolve(data || "{}"));
}));
const file = String(input.tool_input?.file_path ?? input.file_path ?? input.path ?? "").replace(/\\/g, "/");
if (!file.toLowerCase().endsWith("spec/decisions/decisions.md")) process.exit(0);
let current = "";
try { current = readFileSync(file, "utf8"); } catch { process.exit(0); }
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
