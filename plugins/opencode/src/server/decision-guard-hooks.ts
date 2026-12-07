import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { DecisionEdit } from './decision-guards.js';
import type { Plugin } from '@opencode/plugin';
import { Tool } from '@opencode/plugin/effect';

import { inspectDecisionEdits, inspectDecisionWrite } from './decision-guards.js';
import { filePathFromToolInput } from './guard-hooks.js';

const FILE_TOOLS = new Set(['edit', 'write', 'patch']);

function isDecisionPath(root: string, target: string): boolean {
  return resolve(root, target) === join(resolve(root), 'spec/decisions/DECISIONS.md');
}

function editsFromToolInput(input: unknown): DecisionEdit[] {
  if (!input || typeof input !== 'object') return [];
  const record = input as Record<string, unknown>;
  if (Array.isArray(record.edits)) {
    return record.edits.filter((edit): edit is DecisionEdit => Boolean(edit && typeof edit === 'object'));
  }
  // Clients spell these fields differently: OpenCode's native edit tool uses
  // camelCase, while patch-style callers may send snake_case. Accept both.
  const oldString =
    typeof record.oldString === 'string'
      ? record.oldString
      : typeof record.old_string === 'string'
        ? record.old_string
        : undefined;
  const newString =
    typeof record.newString === 'string'
      ? record.newString
      : typeof record.new_string === 'string'
        ? record.new_string
        : undefined;
  if (oldString !== undefined || newString !== undefined) {
    return [{ oldString, newString }];
  }
  return [];
}

export async function setupDecisionGuardHooks(ctx: Plugin.Context): Promise<() => Promise<void>> {
  const root = ctx.location.directory;
  const decisionPath = join(root, 'spec/decisions/DECISIONS.md');
  const registration = await ctx.tool.hook('execute.before', async (event) => {
    if (!FILE_TOOLS.has(event.tool)) return;
    const target = filePathFromToolInput(event.input);
    if (!target || !isDecisionPath(root, target)) return;

    let current: string;
    try {
      current = await readFile(decisionPath, 'utf8');
    } catch {
      return;
    }

    const input = event.input as Record<string, unknown>;
    const check =
      event.tool === 'write' && typeof input.content === 'string'
        ? inspectDecisionWrite(current, input.content)
        : inspectDecisionEdits(current, editsFromToolInput(input));

    if (check.allowed || !check.reason) return;
    throw new Tool.Error({
      message: `Settled decisions stay settled: ${check.reason} Add a new SB entry that supersedes it instead.`,
      metadata: { path: target },
    });
  });
  return async () => {
    await registration.dispose();
  };
}
