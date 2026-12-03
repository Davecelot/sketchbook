import { Rpc } from "@opencode/plugin/rpc";

// Error data shared by every typed Sketchbook failure. `code` uses the
// SKETCHBOOK_* convention so RPC clients classify failures without matching
// message text.
const errorData = {
  type: "object",
  properties: {
    code: { type: "string" },
    command: { type: "string" },
    operationID: { type: "string" },
    message: { type: "string" },
  },
  required: ["code", "message"],
} as const;

const errors = {
  sketchbook_operation: errorData,
  sketchbook_stale_preview: errorData,
  sketchbook_not_found: errorData,
  sketchbook_cancelled: errorData,
  sketchbook_timeout: errorData,
  sketchbook_output_limit: errorData,
  sketchbook_permission: errorData,
  sketchbook_cli_error: errorData,
  sketchbook_incompatible_manifest: errorData,
} as const;

const SESSION_DESCRIPTION =
  "OpenCode session that shows this call's permission prompts. Pass the current session; the TUI does.";

const operationInput = {
  type: "object",
  properties: {
    command: { type: "string", description: "Sketchbook command name from the capabilities manifest." },
    subcommand: { type: "string", description: "Optional subcommand name." },
    args: { type: "array", items: { type: "string" }, description: "Positional arguments." },
    options: {
      type: "object",
      additionalProperties: { type: ["string", "boolean"] },
      description: "Command options keyed by their manifest name.",
    },
    dryRun: { type: "boolean", description: "Force a preview (true) or an apply (false). Mutations preview by default." },
    operationID: {
      type: "string",
      description: "Client-chosen operation ID for cancel/status tracking. Generated when omitted.",
    },
    timeoutMs: { type: "number", description: "Operation resource budget: wall-clock limit in milliseconds." },
    maxOutputBytes: { type: "number", description: "Operation resource budget: maximum engine output bytes." },
    sessionID: { type: "string", description: SESSION_DESCRIPTION },
  },
  required: ["command"],
} as const;

const engineSchema = {
  type: "object",
  properties: {
    source: { type: "string", enum: ["project", "bundled"] },
    path: { type: "string" },
    version: { type: "string" },
  },
  required: ["source", "path", "version"],
} as const;

const previewSummary = {
  type: "object",
  properties: {
    id: { type: "string" },
    fingerprint: { type: "string" },
    status: { type: "string", enum: ["pending", "applied", "stale"] },
  },
  required: ["id", "fingerprint", "status"],
} as const;

const runOutput = {
  type: "object",
  properties: {
    ok: { type: "boolean" },
    operationID: { type: "string" },
    command: { type: "string" },
    dryRun: { type: "boolean" },
    envelope: { type: "object" },
    engine: engineSchema,
    preview: previewSummary,
  },
  required: ["ok", "operationID", "command", "dryRun", "envelope", "engine"],
} as const;

const applyOutput = {
  type: "object",
  properties: {
    ok: { type: "boolean" },
    operationID: { type: "string" },
    command: { type: "string" },
    envelope: { type: "object" },
    engine: engineSchema,
  },
  required: ["ok", "operationID", "command", "envelope", "engine"],
} as const;

const operationStatus = {
  type: "object",
  properties: {
    operationID: { type: "string" },
    command: { type: "string" },
    status: { type: "string", enum: ["running", "completed", "cancelled", "failed"] },
    startedAt: { type: "string" },
    finishedAt: { type: "string" },
    progressCount: { type: "number" },
  },
  required: ["operationID", "command", "status", "startedAt"],
} as const;

export const SketchbookRpc = Rpc.define({
  id: "sketchbook",
  methods: {
    capabilities: {
      input: {
        type: "object",
        properties: {
          sessionID: { type: "string", description: SESSION_DESCRIPTION },
        },
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          protocolVersion: { type: "string" },
          envelopeVersion: { type: "number" },
          engine: {
            type: "object",
            properties: {
              name: { type: "string" },
              version: { type: "string" },
            },
            required: ["name", "version"],
          },
          commands: { type: "array" },
        },
        required: ["protocolVersion", "envelopeVersion", "engine", "commands"],
      },
      errors,
    },
    run: {
      input: operationInput,
      output: runOutput,
      errors,
    },
    preview: {
      input: operationInput,
      output: runOutput,
      errors,
    },
    apply: {
      input: {
        type: "object",
        properties: {
          operationID: { type: "string", description: "Preview operation ID to apply." },
          sessionID: { type: "string", description: SESSION_DESCRIPTION },
        },
        required: ["operationID"],
      },
      output: applyOutput,
      errors,
    },
    cancel: {
      input: {
        type: "object",
        properties: {
          operationID: { type: "string" },
        },
        required: ["operationID"],
      },
      output: {
        type: "object",
        properties: {
          ok: { type: "boolean" },
          operationID: { type: "string" },
          cancelled: { type: "boolean" },
          status: { type: "string" },
        },
        required: ["ok", "operationID", "cancelled", "status"],
      },
      errors,
    },
    status: {
      input: {
        type: "object",
        properties: {
          operationID: { type: "string", description: "Omit to list every tracked operation." },
        },
      },
      output: {
        type: "object",
        properties: {
          ok: { type: "boolean" },
          operations: { type: "array", items: operationStatus },
        },
        required: ["ok", "operations"],
      },
      errors,
    },
  },
  events: {
    progress: {
      schema: {
        type: "object",
        properties: {
          operationID: { type: "string" },
          command: { type: "string" },
          sequence: { type: "number", description: "Monotonic per-operation progress counter." },
          source: { type: "string", enum: ["stdout", "stderr"] },
          line: { type: "string" },
        },
        required: ["operationID", "command", "sequence", "source", "line"],
      },
    },
    operation: {
      schema: {
        type: "object",
        properties: {
          operationID: { type: "string" },
          command: { type: "string" },
          status: { type: "string", enum: ["running", "completed", "cancelled", "failed"] },
        },
        required: ["operationID", "command", "status"],
      },
    },
  },
});
