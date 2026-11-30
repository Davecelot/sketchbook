import type { Plugin } from "@opencode/plugin";
import type { Tool } from "@opencode/schema/tool";
import type { ToolEditor, ToolContext } from "@opencode/plugin/promise/tool";
import { resolveEngine } from "./engine.js";
import { runSketchbook } from "./runner.js";
import { commandInputSchema } from "./schema.js";
import { commandPermissions, assertPermission } from "./permissions.js";
import {
  validateManifest,
  type CapabilitiesManifest,
  type ManifestCommand,
} from "../shared/manifest.js";
import { parseEnvelope } from "../shared/envelope.js";
import { spawnSync } from "node:child_process";

const NAMESPACE = "sketchbook";

export async function setupTools(ctx: Plugin.Context): Promise<void> {
  const root = ctx.location.directory;
  const permission = ctx.permission;
  const manifest = loadCapabilities(root);

  await ctx.tool.transform((editor) => {
    editor.namespace({
      name: NAMESPACE,
      description: `Sketchbook design-system operations (${manifest.engine.name}@${manifest.engine.version}, protocol ${manifest.protocolVersion}).`,
    });

    for (const command of manifest.commands) {
      if (command.name === "capabilities") {
        // The capabilities tool is registered explicitly so it can be called without the project.
        continue;
      }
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
      execute: async () => {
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
      const dryRun = params.dryRun === true;
      const { args, options } = splitInput(params, command);

      await assertPermission(
        permission,
        context.sessionID,
        commandPermissions(root, command, params),
      );

      const { envelope, engine } = await runSketchbook({
        root,
        command: command.name,
        subcommand,
        args,
        options,
        dryRun,
        signal: context.signal,
        onLine: (line, source) => {
          context.progress({
            command: command.name,
            source,
            line,
            engine: engine.source,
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

function splitInput(
  input: Record<string, unknown>,
  command: ManifestCommand,
): { args: string[]; options: Record<string, string | boolean | undefined> } {
  const options: Record<string, string | boolean | undefined> = {};
  const args: string[] = [];

  for (const arg of command.args) {
    const value = input[arg.name];
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      args.push(...value.map(String));
    } else {
      args.push(String(value));
    }
  }

  for (const name of Object.keys(command.options)) {
    if (name in input) options[name] = input[name] as string | boolean | undefined;
  }

  return { args, options };
}

function loadCapabilities(root: string): CapabilitiesManifest {
  const engine = resolveEngine(root);
  const result = spawnSync(
    process.execPath,
    [engine.path, "capabilities", "--json"],
    { cwd: root, shell: false, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  if (result.status !== 0) {
    throw new Error(
      `sketchbook capabilities failed (${result.status ?? "killed"}): ${result.stderr || result.stdout}`,
    );
  }
  const envelope = parseEnvelope(result.stdout, "capabilities");
  return validateManifest(envelope.data);
}
