import { callTool, listTools, loadManifest } from "./tools.js";
function workspaceRoot() {
    return process.env.SKETCHBOOK_ROOT || process.cwd();
}
function writeMessage(message) {
    const body = JSON.stringify(message);
    process.stdout.write(`Content-Length: ${Buffer.byteLength(body, "utf8")}\r\n\r\n${body}`);
}
async function handle(message) {
    if (!message.method)
        return;
    if (message.method === "notifications/initialized" || message.method.startsWith("notifications/"))
        return;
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
    }
    catch (error) {
        writeMessage({
            jsonrpc: "2.0",
            id,
            error: { code: -32000, message: error instanceof Error ? error.message : String(error) },
        });
    }
}
export async function start() {
    let buffer = Buffer.alloc(0);
    process.stdin.on("data", (chunk) => {
        buffer = Buffer.concat([buffer, chunk]);
        while (true) {
            const headerEnd = buffer.indexOf("\r\n\r\n");
            if (headerEnd === -1) {
                const newline = buffer.indexOf("\n");
                if (newline !== -1 && !buffer.subarray(0, newline).includes(Buffer.from("Content-Length"))) {
                    const line = buffer.subarray(0, newline).toString("utf8").trim();
                    buffer = buffer.subarray(newline + 1);
                    if (line)
                        void handle(JSON.parse(line));
                    continue;
                }
                return;
            }
            const header = buffer.subarray(0, headerEnd).toString("utf8");
            const match = /Content-Length:\s*(\d+)/i.exec(header);
            if (!match) {
                buffer = buffer.subarray(headerEnd + 4);
                continue;
            }
            const length = Number(match[1]);
            const start = headerEnd + 4;
            if (buffer.length < start + length)
                return;
            const body = buffer.subarray(start, start + length).toString("utf8");
            buffer = buffer.subarray(start + length);
            void handle(JSON.parse(body));
        }
    });
}
