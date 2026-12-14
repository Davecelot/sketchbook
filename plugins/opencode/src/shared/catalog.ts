import { CATALOG_BASELINE } from "../generated/catalog-baseline.js";

/**
 * Shared catalog surfaces. Skills, slash commands and native subagents are
 * generated from the same source the harness renders client projections from
 * (`harness/templates/agent-catalog`); the bundled baseline in
 * `src/generated/catalog-baseline.ts` is a build-time projection of that
 * source, the same pattern as the CLI capabilities baseline manifest. Nothing
 * here duplicates catalog copy by hand.
 */

export interface CatalogBrief {
  readonly name: string;
  readonly description: string;
  /** Space-separated tool list from the brief frontmatter, "" when unset. */
  readonly tools: string;
  readonly content: string;
  readonly source: string;
}

export interface CatalogSkill {
  readonly name: string;
  readonly description: string;
  readonly autoinvoke: boolean;
  readonly content: string;
  readonly source: string;
  readonly briefs: readonly CatalogBrief[];
}

export interface CatalogCommand {
  readonly name: string;
  readonly description: string;
  readonly argumentHint: string;
  readonly content: string;
  readonly source: string;
}

export interface CatalogBaseline {
  readonly source: string;
  readonly skills: readonly CatalogSkill[];
  readonly commands: readonly CatalogCommand[];
}

export class CatalogValidationError extends Error {}

function assertEntryName(name: string, kind: string, source: string): void {
  if (!name || !/^[a-z][a-z0-9-]*$/.test(name)) {
    throw new CatalogValidationError(`Invalid ${kind} name "${name}" from ${source}`);
  }
}

function assertDescription(description: string, kind: string, source: string): void {
  if (!description || !description.trim()) {
    throw new CatalogValidationError(`Missing description on ${kind} ${source}`);
  }
}

function assertContent(content: string, kind: string, source: string): void {
  if (!content || !content.trim()) {
    throw new CatalogValidationError(`Empty content for ${kind} ${source}`);
  }
}

/** Validates a catalog baseline, throwing `CatalogValidationError` on any bad entry. */
export function validateCatalog(baseline: CatalogBaseline): CatalogBaseline {
  if (!baseline.source) {
    throw new CatalogValidationError("Catalog baseline is missing its source path");
  }
  if (!Array.isArray(baseline.skills) || !Array.isArray(baseline.commands)) {
    throw new CatalogValidationError("Catalog baseline must have skills and commands arrays");
  }

  const skillNames = new Set<string>();
  for (const skill of baseline.skills) {
    assertEntryName(skill.name, "skill", skill.source);
    assertDescription(skill.description, "skill", skill.source);
    assertContent(skill.content, "skill", skill.source);
    if (typeof skill.autoinvoke !== "boolean") {
      throw new CatalogValidationError(`Skill ${skill.name} is missing a boolean autoinvoke flag`);
    }
    if (skillNames.has(skill.name)) {
      throw new CatalogValidationError(`Duplicate skill name "${skill.name}"`);
    }
    skillNames.add(skill.name);

    const briefNames = new Set<string>();
    for (const brief of skill.briefs) {
      assertEntryName(brief.name, "agent brief", brief.source);
      assertDescription(brief.description, "agent brief", brief.source);
      assertContent(brief.content, "agent brief", brief.source);
      if (briefNames.has(brief.name)) {
        throw new CatalogValidationError(`Duplicate agent brief "${brief.name}" in skill ${skill.name}`);
      }
      briefNames.add(brief.name);
    }
  }

  const commandNames = new Set<string>();
  for (const command of baseline.commands) {
    assertEntryName(command.name, "command", command.source);
    assertDescription(command.description, "command", command.source);
    assertContent(command.content, "command", command.source);
    if (commandNames.has(command.name)) {
      throw new CatalogValidationError(`Duplicate command name "${command.name}"`);
    }
    commandNames.add(command.name);
  }

  if (baseline.skills.length === 0 || baseline.commands.length === 0) {
    throw new CatalogValidationError("Catalog baseline must contain at least one skill and one command");
  }
  return baseline;
}

/**
 * The validated bundled baseline. Thrown errors surface at plugin setup, so a
 * stale or hand-broken generated file fails loudly instead of registering
 * partial surfaces.
 */
export function loadCatalogBaseline(): CatalogBaseline {
  return validateCatalog(CATALOG_BASELINE);
}

/**
 * Renders a command body for a session: `<input>` placeholders (the shared
 * catalog convention) become the arguments the person typed.
 */
export function renderCommandBody(body: string, arguments_: string): string {
  const args = arguments_.trim();
  if (!body.includes("<input>")) {
    return args ? `${body}\n\n${args}` : body;
  }
  return body.replaceAll("<input>", args);
}

// Host built-ins such as OpenCode's /init must keep working, so every
// Sketchbook slash command is namespaced; the shared catalog texts name the
// bare command (other clients use it), so their `/<name>` mentions follow.
export const slashCommandName = (name: string): string => `sketchbook-${name}`;

export function prefixCommandMentions(text: string, names: readonly string[]): string {
  if (names.length === 0) return text;
  const alternatives = [...names].sort((a, b) => b.length - a.length).join("|");
  return text.replace(new RegExp(`(^|[\\s\`("'])/(${alternatives})(?=$|[\\s\`)"'.,:;!?])`, "g"), (_match, lead: string, name: string) => `${lead}/${slashCommandName(name)}`);
}

export const catalogSkillIDs =(baseline: CatalogBaseline): string[] =>
  baseline.skills.map((skill) => skill.name);
