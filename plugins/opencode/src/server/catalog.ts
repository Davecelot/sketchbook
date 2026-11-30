import type { Agent, Plugin, Skill } from "@opencode/plugin";
import type { AgentEditor } from "@opencode/plugin/promise/agent";
import type { CommandDefinition } from "@opencode/plugin/promise/command";
import { loadCatalogBaseline, renderCommandBody } from "../shared/catalog.js";
import type { CatalogBaseline, CatalogCommand, CatalogSkill } from "../shared/catalog.js";

/**
 * Registers the shared Sketchbook catalog as OpenCode surfaces: embedded
 * skills, slash commands, and native subagents (one per skill agent brief).
 * Everything comes from the bundled catalog baseline; no copies are defined
 * here.
 */
export async function setupCatalogSurfaces(ctx: Plugin.Context, baseline: CatalogBaseline = loadCatalogBaseline()): Promise<void> {
  await ctx.skill.transform((editor) => {
    const existing = new Set<string>(editor.list().map((skill) => skill.id));
    for (const skill of baseline.skills) {
      if (existing.has(skill.name)) continue; // the location already provides it
      editor.add(embedSkill(skill));
    }
  });

  await ctx.command.transform((editor) => {
    for (const command of baseline.commands) {
      editor.add(commandDefinition(ctx, command));
    }
  });

  await ctx.agent.transform((editor) => {
    const existing = new Set<string>(editor.list().map((agent) => agent.id));
    for (const brief of baseline.skills.flatMap((skill) => skill.briefs)) {
      const id = `sketchbook/${brief.name}`;
      if (existing.has(id)) continue;
      pushAgent(editor, nativeSubagent(id, brief));
    }
  });
}

function embedSkill(skill: CatalogSkill): Skill.Info {
  return {
    id: skill.name as unknown as Skill.ID,
    name: skill.name as unknown as Skill.Name,
    description: skill.description,
    autoinvoke: skill.autoinvoke,
    path: skill.source as unknown as Skill.Info["path"],
    content: skill.content,
  };
}

function commandDefinition(ctx: Plugin.Context, command: CatalogCommand): CommandDefinition {
  const description = `Sketchbook: ${command.description}`;
  return {
    name: command.name,
    description: command.argumentHint ? `${description} (usage: ${command.argumentHint})` : description,
    execute: async (invocation) => {
      await ctx.session.prompt({
        sessionID: invocation.sessionID,
        text: renderCommandBody(command.content, invocation.prompt.text),
      });
    },
  };
}

function nativeSubagent(id: string, brief: { name: string; description: string; tools: string; content: string }): Agent.Info {
  return {
    id: id as unknown as Agent.ID,
    name: brief.name as unknown as Agent.Name,
    description: brief.description,
    mode: "subagent",
    hidden: false,
    request: { settings: {}, headers: {}, body: {} },
    system: brief.content,
    permissions: [],
  };
}

// OpenCode 2.4's agent editor exposes list/get/default/update/remove but no
// `add`, and `list()` returns a copy, so mutating it is silently dropped on a
// real host. `update()` on a new id creates the agent.
function pushAgent(editor: AgentEditor, agent: Agent.Info): void {
  editor.update(agent.id as string, (created) => {
    Object.assign(created, agent);
  });
}
