import type { Plugin } from "@opencode/plugin";
import type { Tool } from "@opencode/schema/tool";
import type { ToolEditor, ToolContext } from "@opencode/plugin/promise/tool";
import { commandInputSchema } from "./schema.js";
import { executeOperation, loadCapabilities, previewOperation, applyPreview, splitInput, StalePreviewError } from "./operations.js";
import { resolveEngine } from "./engine.js";
import { BASELINE_MANIFEST } from "../generated/baseline-manifest.js";
import { operationMutates, type ManifestCommand } from "../shared/manifest.js";

const NAMESPACE = "sketchbook";

// The host lists only pinned tools in full; every other tool is reached through `search`,
// so the namespace line is all an agent sees when it decides where a design change goes.
const NAMESPACE_DESCRIPTION =
  "This project's design system. Use these tools instead of editing brand.config.json, spec/ or generated files by hand: "
  + "foundations (color, typography, radius and corners, spacing, density, motion), tokens, components and their outputs. "
  + "A change returns a preview; apply it with sketchbook.apply_preview.";
const PINNED_TOOLS = new Set(["tokens", "apply_preview"]);

/** The exact host Code Mode call the model can copy from the preview result. */
const applyPreviewHint = (operationID: string): string =>
  `await tools.${NAMESPACE}.apply_preview({ operationID: "${operationID}" })`;

const toolOptions = (name: string) =>
  ({ namespace: NAMESPACE, codemode: PINNED_TOOLS.has(name) ? { pinned: true } : true }) as const;

export async function setupTools(ctx: Plugin.Context): Promise<void> {
  const root = ctx.location.directory;
  const permission = ctx.permission;
  // Registration uses the bundled baseline so plugin setup never executes a
  // project-local engine. Operations and explicit capabilities requests still
  // load and validate the active engine lazily.
  const manifest = BASELINE_MANIFEST;

  await ctx.tool.transform((editor) => {
    editor.namespace({
      name: NAMESPACE,
      description: NAMESPACE_DESCRIPTION,
    });

    for (const command of manifest.commands) {
      if (command.name === "capabilities") {
        // The capabilities tool is registered explicitly so it can be called without the project.
        continue;
      }
      // Interactive terminal workflows get native TUI/Desktop experiences instead
      // of being embedded in a child process.
      if (command.interactiveOnly) continue;
      registerCommandTool(editor, root, permission, command);
    }

    registerApplyPreviewTool(editor, root, permission);

    editor.add({
      name: "capabilities",
      description:
        "Return the Sketchbook engine capabilities manifest for the active location, including every available command and its automation contract.",
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      } satisfies Tool.ValueSchema,
      options: toolOptions("capabilities"),
      execute: async (input: unknown, context: ToolContext) => {
        const manifest = await loadCapabilities(root, {
          permission,
          sessionID: context.sessionID,
        });
        return {
          content: JSON.stringify(manifest, null, 2),
          metadata: { engine: manifest.engine },
        };
      },
    });
  });
}

function registerApplyPreviewTool(
  editor: ToolEditor,
  root: string,
  permission: Plugin.Context["permission"],
): void {
  editor.add({
    name: "apply_preview",
    description:
      "Apply a previously created Sketchbook preview after revalidating its current plan. Use the preview ID returned by a supported mutation tool.",
    input: {
      type: "object",
      properties: {
        operationID: {
          type: "string",
          description: "The preview operation ID returned by a Sketchbook mutation preview.",
        },
      },
      required: ["operationID"],
      additionalProperties: false,
    } satisfies Tool.ValueSchema,
    options: toolOptions("apply_preview"),
    execute: async (input: unknown, context: ToolContext) => {
      const params = input as Record<string, unknown>;
      const operationID = typeof params.operationID === "string" ? params.operationID : "";
      try {
        const result = await applyPreview({
          operationID,
          root,
          permission,
          sessionID: context.sessionID,
          signal: context.signal,
        });
        return {
          content: JSON.stringify(result.envelope, null, 2),
          metadata: {
            ok: true,
            changed: result.envelope.changed,
            engine: result.engine,
            appliedPreview: operationID,
          },
        };
      } catch (error) {
        if (error instanceof StalePreviewError) {
          return {
            content: JSON.stringify({
              ok: false,
              command: "apply_preview",
              code: error.code,
              message: error.message,
            }, null, 2),
            metadata: { ok: false, stale: true },
          };
        }
        throw error;
      }
    },
  });
}

function registerCommandTool(
  editor: ToolEditor,
  root: string,
  permission: Plugin.Context["permission"],
  command: ManifestCommand,
): void {
  const toolName = command.name.replace(/\//g, "_");
  const inputSchema = commandInputSchema(command);

  editor.add({
    name: toolName,
    description: `${command.summary} Examples: ${command.examples.join("; ") || command.usage}`,
    input: inputSchema as Tool.ValueSchema,
    options: toolOptions(toolName),
    execute: async (input: unknown, context: ToolContext) => {
      const params = input as Record<string, unknown>;
      const subcommand = typeof params.subcommand === "string" ? params.subcommand : undefined;
      // Let the operation service choose the safe preview default; only an explicit
      // false from the caller means "apply".
      const dryRun = typeof params.dryRun === "boolean" ? params.dryRun : undefined;
      const engineInfo = resolveEngine(root);
      const { args, options } = splitInput(params, command);
      const operation = {
        root,
        command: command.name,
        subcommand,
        args,
        options,
        signal: context.signal,
        permission,
        sessionID: context.sessionID,
        onLine: (line: string, source: "stdout" | "stderr") => {
          context.progress({
            command: command.name,
            source,
            line,
            engine: engineInfo.source,
          }).catch(() => {
            // Progress failures are best-effort.
          });
        },
      };

      // Supported mutations use the shared preview store. Direct apply remains
      // available for explicitly requested, non-previewable operations.
      const result = operationMutates(command, subcommand) && command.dryRun && dryRun !== false
        ? await previewOperation(operation)
        : await executeOperation({ ...operation, dryRun });

      if ("id" in result && "fingerprint" in result) {
        const preview = { id: result.id, fingerprint: result.fingerprint, status: result.status };
        // The model only reads content, and the CLI plan's own `next` still
        // suggests a direct non-dry-run; override it with the shared apply flow.
        const applyCall = applyPreviewHint(result.id);
        return {
          content: JSON.stringify({
            preview: { ...preview, apply: applyCall },
            plan: { ...result.plan, next: applyCall },
          }, null, 2),
          metadata: { ok: true, preview, engine: engineInfo },
        };
      }

      const envelope = result.envelope;
      const engine = result.engine;
      const text = JSON.stringify(envelope, null, 2);
      if (!envelope.ok) {
        return {
          content: text,
          metadata: { ok: false, engine },
        };
      }
      return {
        content: text,
        metadata: { ok: true, changed: envelope.changed, engine },
      };
    },
  });
}
