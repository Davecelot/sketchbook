import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { cwd } from "node:process";
import type { Plugin } from "@opencode/plugin";
import { CATALOG_BASELINE } from "../generated/catalog-baseline.js";
import {
  prefixCommandMentions,
  CatalogValidationError,
  loadCatalogBaseline,
  renderCommandBody,
  validateCatalog,
} from "../shared/catalog.js";
import type { CatalogBaseline } from "../shared/catalog.js";
import { setupCatalogSurfaces } from "../server/catalog.js";

const repoRoot = join(cwd(), "..", "..");

const squish = (text: string): string => text.replaceAll(/\s+/g, " ").trim();

const readSource = (source: string): string => {
  const path = join(repoRoot, source);
  assert.ok(existsSync(path), `${source} should exist in the shared catalog`);
  return readFileSync(path, "utf8");
};

test("the bundled catalog baseline is valid and non-empty", () => {
  const baseline = loadCatalogBaseline();
  assert.equal(baseline.source, "harness/templates/agent-catalog");
  assert.ok(baseline.skills.length >= 10);
  assert.ok(baseline.commands.length >= 10);
  assert.ok(baseline.skills.some((skill) => skill.briefs.length > 0));
});

test("every generated skill matches its shared catalog source", () => {
  for (const skill of CATALOG_BASELINE.skills) {
    const source = readSource(skill.source);
    assert.ok(squish(source).includes(squish(skill.description)), `description of ${skill.name} comes from ${skill.source}`);
    assert.ok(squish(source).includes(squish(skill.content)), `content of ${skill.name} comes from ${skill.source}`);
  }
});

test("every generated command matches its shared catalog source", () => {
  for (const command of CATALOG_BASELINE.commands) {
    const source = readSource(command.source);
    assert.ok(squish(source).includes(squish(command.description)), `description of ${command.name} comes from ${command.source}`);
    assert.ok(squish(source).includes(squish(command.content)), `content of ${command.name} comes from ${command.source}`);
  }
});

test("agent briefs stay nested under their skill's agents directory", () => {
  for (const skill of CATALOG_BASELINE.skills) {
    for (const brief of skill.briefs) {
      assert.ok(brief.source.startsWith(`${skill.source.slice(0, -"SKILL.md".length)}agents/`));
      const source = readSource(brief.source);
      assert.ok(squish(source).includes(squish(brief.description)), `description of ${brief.name} comes from ${brief.source}`);
      assert.ok(squish(source).includes(squish(brief.content)), `content of ${brief.name} comes from ${brief.source}`);
    }
  }
});

test("generated descriptions are present for every surface", () => {
  for (const skill of CATALOG_BASELINE.skills) {
    assert.ok(skill.description.trim().length > 20, `skill ${skill.name} has a real description`);
    for (const brief of skill.briefs) {
      assert.ok(brief.description.trim().length > 20, `brief ${brief.name} has a real description`);
    }
  }
  for (const command of CATALOG_BASELINE.commands) {
    assert.ok(command.description.trim().length > 20, `command ${command.name} has a real description`);
  }
});

test("no duplicate skill, command or agent brief ids", () => {
  const skills = CATALOG_BASELINE.skills.map((skill) => skill.name);
  assert.equal(new Set(skills).size, skills.length);
  const commands = CATALOG_BASELINE.commands.map((command) => command.name);
  assert.equal(new Set(commands).size, commands.length);
  for (const skill of CATALOG_BASELINE.skills) {
    const briefs = skill.briefs.map((brief) => brief.name);
    assert.equal(new Set(briefs).size, briefs.length);
  }
});

test("skills that must not auto-invoke are marked, the rest are", () => {
  for (const skill of CATALOG_BASELINE.skills) {
    if (skill.name === "forge-me-a-skill" || skill.name === "hammock") {
      assert.equal(skill.autoinvoke, false, `${skill.name} is a workflow editor`);
    } else {
      assert.equal(skill.autoinvoke, true);
    }
  }
});

test("validation fails on invalid catalog entries", () => {
  const valid = CATALOG_BASELINE;
  const missingDescription = {
    ...valid,
    skills: [{ ...valid.skills[0]!, description: "   " }],
  };
  assert.throws(() => validateCatalog(missingDescription), CatalogValidationError);

  const emptyContent = {
    ...valid,
    commands: [{ ...valid.commands[0]!, content: "" }],
  };
  assert.throws(() => validateCatalog(emptyContent), CatalogValidationError);

  const badName = {
    ...valid,
    skills: [{ ...valid.skills[0]!, name: "Bad Name" }],
  };
  assert.throws(() => validateCatalog(badName), CatalogValidationError);

  const duplicateSkill = {
    ...valid,
    skills: [valid.skills[0]!, valid.skills[0]!],
  };
  assert.throws(() => validateCatalog(duplicateSkill), /Duplicate skill name/);

  const duplicateBrief = {
    ...valid,
    skills: [
      {
        ...valid.skills[0]!,
        briefs: [valid.skills[0]!.briefs[0]!, valid.skills[0]!.briefs[0]!],
      },
    ],
  };
  assert.throws(() => validateCatalog(duplicateBrief), /Duplicate agent brief/);

  const duplicateCommand = {
    ...valid,
    commands: [valid.commands[0]!, valid.commands[0]!],
  };
  assert.throws(() => validateCatalog(duplicateCommand), /Duplicate command name/);

  const emptyBaseline: CatalogBaseline = { source: valid.source, skills: [], commands: [] };
  assert.throws(() => validateCatalog(emptyBaseline), CatalogValidationError);

  const missingAutoinvoke = {
    ...valid,
    skills: [{ ...valid.skills[0]!, autoinvoke: undefined }],
  };
  assert.throws(() => validateCatalog(missingAutoinvoke as unknown as CatalogBaseline), /autoinvoke/);
});

test("renderCommandBody substitutes <input> with the arguments", () => {
  assert.equal(renderCommandBody('Add the component "<input>".', "Card"), 'Add the component "Card".');
  // No placeholder: the arguments are appended, never dropped.
  assert.equal(renderCommandBody("Run the checks.", "--all"), "Run the checks.\n\n--all");
  assert.equal(renderCommandBody("Run the checks.", ""), "Run the checks.");
});

interface CapturedSurfaces {
  skills: unknown[];
  commands: { name: string; description: string; execute: (input: { sessionID: string; prompt: { text: string } }) => Promise<void> }[];
  agents: unknown[];
  prompted: { sessionID: string; text: string }[];
}

function makeContext(_baseline: CatalogBaseline): { ctx: Plugin.Context; captured: CapturedSurfaces } {
  const captured: CapturedSurfaces = { skills: [], commands: [], agents: [], prompted: [] };
  const ctx = {
    skill: {
      transform: async (callback: (editor: unknown) => void) => {
        callback({
          list: () => [] as { id: string }[],
          add: (skill: unknown) => captured.skills.push(skill),
        });
      },
    },
    command: {
      transform: async (callback: (editor: unknown) => void) => {
        callback({ add: (definition: unknown) => captured.commands.push(definition as never) });
      },
    },
    agent: {
      transform: async (callback: (editor: unknown) => void) => {
        const list: unknown[] = [];
        const byID = new Map<string, unknown>();
        callback({
          list: () => list,
          update: (id: string, update: (agent: Record<string, unknown>) => void) => {
            let agent = byID.get(id) as Record<string, unknown> | undefined;
            if (!agent) {
              agent = { id };
              byID.set(id, agent);
              list.push(agent);
            }
            update(agent);
          },
        });
        captured.agents.push(...list);
      },
    },
    session: {
      prompt: async (input: { sessionID: string; text: string }) => {
        captured.prompted.push(input);
      },
    },
  } as unknown as Plugin.Context;
  return { ctx, captured };
}

test("embedded skills point at their folder in the engine package, where the files they name ship", async () => {
  const { ctx, captured } = makeContext(CATALOG_BASELINE);
  await setupCatalogSurfaces(ctx, CATALOG_BASELINE);
  for (const skill of captured.skills as { name: string; path: string; content: string }[]) {
    assert.ok(isAbsolute(skill.path) && existsSync(skill.path), `${skill.name}: ${skill.path}`);
    assert.ok(skill.content.includes(`are in ${dirname(skill.path)}.`), `${skill.name} says where its files are`);
  }
});

test("setupCatalogSurfaces registers every skill, command and subagent from the baseline", async () => {
  const { ctx, captured } = makeContext(CATALOG_BASELINE);
  await setupCatalogSurfaces(ctx, CATALOG_BASELINE);

  assert.equal(captured.skills.length, CATALOG_BASELINE.skills.length);
  const skillIDs = captured.skills.map((skill) => (skill as { id: string }).id);
  assert.deepEqual([...skillIDs].sort(), [...CATALOG_BASELINE.skills.map((skill) => skill.name)].sort());

  assert.equal(captured.commands.length, CATALOG_BASELINE.commands.length);
  assert.deepEqual(
    captured.commands.map((command) => command.name).sort(),
    CATALOG_BASELINE.commands.map((command) => `sketchbook-${command.name}`).sort(),
  );

  const expectedBriefs = CATALOG_BASELINE.skills.flatMap((skill) => skill.briefs);
  assert.equal(captured.agents.length, expectedBriefs.length);
  const agentIDs = captured.agents.map((agent) => (agent as { id: string }).id);
  assert.equal(new Set(agentIDs).size, agentIDs.length);
  for (const agent of captured.agents) {
    assert.equal((agent as { mode: string }).mode, "subagent");
    assert.ok(((agent as { system: string }).system ?? "").trim().length > 0);
    assert.equal((agent as { hidden: boolean }).hidden, false);
  }
});

test("agents register through update(), even when list() returns a copy", async () => {
  // A real OpenCode 2.4 host returns a copy from list(); mutating it is a
  // silent no-op. Regression test for the pushAgent bug found on-host.
  const { ctx, captured } = makeContext(CATALOG_BASELINE);
  (ctx.agent as { transform: unknown }).transform = async (callback: (editor: unknown) => void) => {
    callback({
      list: () => [{ id: "build" }, { id: "explore" }], // fresh copies every call
      update: (id: string, update: (agent: { id: string }) => void) => {
        const agent = { id } as { id: string; [key: string]: unknown };
        update(agent);
        captured.agents.push(agent);
      },
    });
  };
  await setupCatalogSurfaces(ctx, CATALOG_BASELINE);
  const expectedBriefs = CATALOG_BASELINE.skills.flatMap((skill) => skill.briefs);
  assert.equal(captured.agents.length, expectedBriefs.length);
  for (const agent of captured.agents) {
    assert.equal((agent as { mode: string }).mode, "subagent");
  }
});

test("slash commands execute by prompting the session with the rendered body", async () => {
  const { ctx, captured } = makeContext(CATALOG_BASELINE);
  await setupCatalogSurfaces(ctx, CATALOG_BASELINE);

  const add = captured.commands.find((command) => command.name === "sketchbook-add");
  assert.ok(add, "the add command from the catalog is registered");
  assert.match(add.description, /^Sketchbook: /);

  await add.execute({ sessionID: "ses_test", prompt: { text: "Card --blank" } });
  assert.equal(captured.prompted.length, 1);
  assert.equal(captured.prompted[0]!.sessionID, "ses_test");
  assert.ok(captured.prompted[0]!.text.includes("Card --blank"));
  assert.ok(!captured.prompted[0]!.text.includes("<input>"), "the placeholder is replaced");
});

test("slash commands never take a host built-in name such as /init", async () => {
  const { ctx, captured } = makeContext(CATALOG_BASELINE);
  await setupCatalogSurfaces(ctx, CATALOG_BASELINE);
  for (const command of captured.commands) assert.match(command.name, /^sketchbook-/);
  assert.ok(!captured.commands.some((command) => command.name === "init"));
});

test("embedded texts name the prefixed commands, and leave paths and other words alone", async () => {
  assert.equal(
    prefixCommandMentions("Run `/add <Name>`, then /start. Keep src/add and /addition.", ["add", "start"]),
    "Run `/sketchbook-add <Name>`, then /sketchbook-start. Keep src/add and /addition.",
  );
  const { ctx, captured } = makeContext(CATALOG_BASELINE);
  await setupCatalogSurfaces(ctx, CATALOG_BASELINE);
  const texts = [
    ...captured.skills.map((skill) => (skill as { content: string }).content),
    ...captured.agents.map((agent) => (agent as { system: string }).system),
  ];
  const bare = new RegExp(`(^|[\\s\`(])/(${CATALOG_BASELINE.commands.map((command) => command.name).join("|")})(?=[\\s\`).,:])`);
  for (const text of texts) assert.doesNotMatch(text, bare);
});

test("registration skips surfaces the location already provides", async () => {
  const { ctx, captured } = makeContext(CATALOG_BASELINE);
  const existing = CATALOG_BASELINE.skills[0]!.name;
  (ctx.skill as { transform: unknown }).transform = async (callback: (editor: unknown) => void) => {
    callback({ list: () => [{ id: existing }], add: (skill: unknown) => captured.skills.push(skill) });
  };
  await setupCatalogSurfaces(ctx, CATALOG_BASELINE);
  assert.ok(!captured.skills.some((skill) => (skill as { id: string }).id === existing));
  assert.equal(captured.skills.length, CATALOG_BASELINE.skills.length - 1);
});
