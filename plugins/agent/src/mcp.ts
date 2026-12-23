import { callTool, listTools, loadManifest } from "./tools.js";

interface JsonRpc {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

export const MCP_MAX_BYTES = 4 * 1024 * 1024;

export function workspaceRoot(): string {
  return process.env.SKETCHBOOK_ROOT || process.env.CURSOR_PROJECT_DIR || process.cwd();
}

function writeMessage(message: unknown): void {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function parseError(id: string | number | null = null): void {
  writeMessage({ jsonrpc: "2.0", id, error: { code: -32700, message: "Parse error" } });
}

async function handle(message: JsonRpc): Promise<void> {
  if (!message.method) return;
  if (message.method === "notifications/initialized" || message.method.startsWith("notifications/")) return;
  const id = message.id ?? null;
  try {
    if (message.method === "initialize") {
      writeMessage({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "sketchbook", version: "0.1.0" },
        },
      });
      return;
    }
    if (message.method === "tools/list") {
      const manifest = await loadManifest(workspaceRoot());
      writeMessage({ jsonrpc: "2.0", id, result: { tools: listTools(manifest) } });
      return;
    }
    if (message.method === "tools/call") {
      const params = message.params ?? {};
      const name = String(params.name ?? "");
      const result = await callTool(workspaceRoot(), name, params.arguments ?? {});
      writeMessage({
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: result.content }],
          isError: result.isError === true,
        },
      });
      return;
    }
    if (message.method === "ping") {
      writeMessage({ jsonrpc: "2.0", id, result: {} });
      return;
    }
    writeMessage({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${message.method}` } });
  } catch (error) {
    writeMessage({
      jsonrpc: "2.0",
      id,
      error: { code: -32000, message: error instanceof Error ? error.message : String(error) },
    });
  }
}

function invalidRequest(id: string | number | null = null): void {
  writeMessage({ jsonrpc: "2.0", id, error: { code: -32600, message: "Invalid Request" } });
}

function handleLine(line: string): void {
  if (!line) return;
  if (Buffer.byteLength(line, "utf8") > MCP_MAX_BYTES) {
    parseError();
    return;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    parseError();
    return;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    invalidRequest();
    return;
  }
  void handle(parsed as JsonRpc);
}

export async function start(): Promise<void> {
  let buffer = Buffer.alloc(0);
  process.stdin.on("data", (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk]);
    if (buffer.length > MCP_MAX_BYTES) {
      parseError();
      buffer = Buffer.alloc(0);
      return;
    }
    while (true) {
      const newline = buffer.indexOf("\n");
      if (newline === -1) {
        if (buffer.length > MCP_MAX_BYTES) {
          parseError();
          buffer = Buffer.alloc(0);
        }
        return;
      }
      const line = buffer.subarray(0, newline).toString("utf8").replace(/\r$/, "").trim();
      buffer = buffer.subarray(newline + 1);
      handleLine(line);
    }
  });
}
