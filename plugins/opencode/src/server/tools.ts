import type { Plugin } from "@opencode/plugin";
import type { Tool } from "@opencode/schema/tool";
import type { ToolEditor, ToolContext } from "@opencode/plugin/promise/tool";
import { commandInputSchema } from "./schema.js";
import { executeOperation, loadCapabilities, splitInput } from "./operations.js";
import { resolveEngine } from "./engine.js";
import { BASELINE_MANIFEST } from "../generated/baseline-manifest.js";
import type { ManifestCommand } from "../shared/manifest.js";

const NAMESPACE = "sketchbook";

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
      description: `Sketchbook design-system operations (baseline protocol ${manifest.protocolVersion}).`,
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

    editor.add({
      name: "capabilities",
      description:
        "Return the Sketchbook engine capabilities manifest for the active location, including every available command and its automation contract.",
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      } satisfies Tool.ValueSchema,
      options: { namespace: NAMESPACE, codemode: true },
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
    options: { namespace: NAMESPACE, codemode: true },
    execute: async (input: unknown, context: ToolContext) => {
      const params = input as Record<string, unknown>;
      const subcommand = typeof params.subcommand === "string" ? params.subcommand : undefined;
      // Let the operation service choose the safe preview default; only an explicit
      // false from the caller means "apply".
      const dryRun = typeof params.dryRun === "boolean" ? params.dryRun : undefined;
      const engineInfo = resolveEngine(root);
      const { args, options } = splitInput(params, command);

      const { envelope, engine } = await executeOperation({
        root,
        command: command.name,
        subcommand,
        args,
        options,
        dryRun,
        signal: context.signal,
        permission,
        sessionID: context.sessionID,
        onLine: (line, source) => {
          context.progress({
            command: command.name,
            source,
            line,
            engine: engineInfo.source,
          }).catch(() => {
            // Progress failures are best-effort.
          });
        },
      });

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
