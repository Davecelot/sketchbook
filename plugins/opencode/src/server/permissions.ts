import type { Plugin } from "@opencode/plugin";
import type { ManifestCommand } from "../shared/manifest.js";

export const ACTIONS = {
  run: "sketchbook.run",
  mutate: "sketchbook.mutate",
  init: "sketchbook.init",
  external: "sketchbook.external",
} as const;

export interface CommandPermissions {
  actions: string[];
  resources: string[];
  metadata: Record<string, unknown>;
}

export function commandPermissions(
  root: string,
  command: ManifestCommand,
  input: Record<string, unknown>,
): CommandPermissions {
  const actions: string[] = [ACTIONS.run];
  if (command.mutates) actions.push(ACTIONS.mutate);
  if (command.name === "init") actions.push(ACTIONS.init);

  // Commands that explicitly say they do not need a project may still receive a directory;
  // init is the exception because it may create the directory itself.
  const resources = command.name === "init" && typeof input.directory === "string"
    ? [input.directory]
    : [root];

  return {
    actions,
    resources,
    metadata: {
      command: command.name,
      subcommand: input.subcommand,
      mutates: command.mutates,
      dryRun: input.dryRun === true,
    },
  };
}

export async function assertPermission(
  permission: Plugin.Context["permission"],
  sessionID: string,
  perm: CommandPermissions,
): Promise<void> {
  for (const action of perm.actions) {
    await permission.assert({
      sessionID: sessionID as never,
      action,
      resources: perm.resources,
      metadata: perm.metadata,
    });
  }
}
