import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Plugin } from '@opencode/plugin';

import { setupDecisionGuardHooks } from '../server/decision-guard-hooks.js';
import { setupGuardHooks } from '../server/guard-hooks.js';

/**
 * Integration tests for the host-facing guard hooks. The OpenCode host surface
 * (`ctx.tool.hook`) is mocked the same way the other plugin tests mock their
 * host: the hook captures the `execute.before` listener so tests can drive it
 * exactly as the host would.
 */

type HookFn = (event: { tool: string; input: unknown }) => unknown;

interface HookHarness {
  hook: HookFn;
}

const capture = async (
  setup: (ctx: Plugin.Context) => Promise<() => Promise<void>>,
  root: string,
): Promise<HookHarness> => {
  let hook: HookFn = () => undefined;
  const ctx = {
    location: { directory: root },
    tool: {
      hook: async (_event: string, fn: HookFn) => {
        hook = fn;
        return { dispose: async () => {} };
      },
    },
  } as never as Plugin.Context;
  await setup(ctx);
  return {
    hook: (event) => {
      // Guard listeners may throw synchronously (generated-path guard) or
      // return a rejected promise (decision guard, which reads the file
      // first). Routing the call through a promise normalizes both into
      // rejections the tests can assert on.
      return Promise.resolve().then(() => hook(event));
    },
  };
};

const rejectsGuard = async (harness: HookHarness, tool: string, input: unknown, match: RegExp): Promise<void> => {
  await assert.rejects(
    (): Promise<unknown> => Promise.resolve(harness.hook({ tool, input })),
    (error: { _tag?: string; message?: string }) => {
      assert.equal(error._tag, 'Tool.Error', 'guards raise the host Tool.Error');
      assert.match(error.message ?? '', match);
      return true;
    },
  );
};

const tmpProject = async (prefix: string): Promise<string> => mkdtemp(join(tmpdir(), prefix));

// ---------------------------------------------------------------- generated

test('generated-path guard blocks native writes to generated output', async () => {
  const root = await tmpProject('sketchbook-plugin-guard-');
  try {
    const harness = await capture(setupGuardHooks, root);
    for (const target of [
      join(root, 'generated/css/tokens.css'),
      join(root, 'generated', 'js/app.js'),
      join(root, 'src/components/button/button.styles.ts'),
      join(root, 'src/index.ts'),
      join(root, 'spec/tokens/foundation/color.json'),
      join(root, 'spec/tokens/interface.json'),
    ]) {
      await rejectsGuard(harness, 'write', { file_path: target, content: 'x' }, /generated output/i);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('generated-path guard leaves owned sources alone', async () => {
  const root = await tmpProject('sketchbook-plugin-guard-own-');
  try {
    const harness = await capture(setupGuardHooks, root);
    for (const target of [
      join(root, 'src/components/button/Button.ts'),
      join(root, 'spec/tokens/semantic/light.tokens.json'),
      join(root, 'spec/components/button/contract.json'),
      join(root, 'src/generated-helpers/readme.md'),
    ]) {
      await harness.hook({ tool: 'write', input: { file_path: target } });
      await harness.hook({ tool: 'edit', input: { file_path: target } });
      await harness.hook({ tool: 'patch', input: { path: target } });
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('generated-path guard resolves and normalizes the target path', async () => {
  const root = await tmpProject('sketchbook-plugin-guard-res-');
  try {
    const harness = await capture(setupGuardHooks, root);
    // Relative and traversal spellings of the same generated file are caught.
    await rejectsGuard(
      harness,
      'edit',
      { file_path: join(root, 'src', '..', 'generated', 'css', 'tokens.css') },
      /generated output/i,
    );
    // The generated directory itself is not a file the guard names, but
    // everything under it is.
    await harness.hook({ tool: 'write', input: { file_path: join(root, 'generated') } });
    await rejectsGuard(harness, 'write', { file_path: join(root, 'generated', 'a') }, /generated output/i);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('generated-path guard is textual: symlink aliases follow their path spelling', async () => {
  const root = await tmpProject('sketchbook-plugin-guard-link-');
  try {
    await mkdir(join(root, 'generated/css'), { recursive: true });
    await mkdir(join(root, 'src'), { recursive: true });
    await writeFile(join(root, 'generated/css/tokens.css'), 'real output');
    await writeFile(join(root, 'src/theme.source.ts'), 'real source');
    // An alias whose path lands on a protected pattern is blocked even though
    // the link target is an owned source file.
    await symlink(join(root, 'src/theme.source.ts'), join(root, 'src/index.ts'));
    // An alias that avoids every protected pattern points at generated output
    // without matching one; this guard is a path-policy net, not a filesystem
    // boundary — the host's own file permissions still apply to the target.
    await symlink(join(root, 'generated/css/tokens.css'), join(root, 'src/theme.alias.ts'));
    const harness = await capture(setupGuardHooks, root);
    await rejectsGuard(harness, 'write', { file_path: join(root, 'src/index.ts') }, /src\/index\.ts/);
    await harness.hook({
      tool: 'write',
      input: { file_path: join(root, 'src/theme.alias.ts') },
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('generated-path guard scopes to its registered location, including nested projects', async () => {
  const root = await tmpProject('sketchbook-plugin-guard-nest-');
  try {
    const nested = join(root, 'examples', 'web');
    await mkdir(join(nested, 'generated/css'), { recursive: true });
    // A guard registered at the outer root does not reach a nested project's
    // generated tree: patterns are anchored to the guard's own location.
    const outer = await capture(setupGuardHooks, root);
    await outer.hook({
      tool: 'write',
      input: { file_path: join(nested, 'generated/css/tokens.css') },
    });
    // A guard registered at the nested location protects it.
    const inner = await capture(setupGuardHooks, nested);
    await rejectsGuard(inner, 'edit', { file_path: join(nested, 'generated/css/tokens.css') }, /generated output/i);
    // And the inner guard still ignores the outer project's sources.
    await inner.hook({
      tool: 'write',
      input: { file_path: join(root, 'src/index.ts') },
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('generated-path guard only inspects file tools and inputs with a path', async () => {
  const root = await tmpProject('sketchbook-plugin-guard-tool-');
  try {
    const harness = await capture(setupGuardHooks, root);
    // Non-file tools never trip the guard, even on generated paths.
    await harness.hook({
      tool: 'bash',
      input: { command: `echo x > ${join(root, 'generated/css/tokens.css')}` },
    });
    // File tools without a usable path are ignored.
    await harness.hook({ tool: 'write', input: {} });
    await harness.hook({ tool: 'edit', input: { file_path: '   ' } });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('disposing the generated-path guard unregisters the hook', async () => {
  const root = await tmpProject('sketchbook-plugin-guard-dispose-');
  try {
    let hook: HookFn = () => undefined;
    let disposed = false;
    const ctx = {
      location: { directory: root },
      tool: {
        hook: async (_event: string, fn: HookFn) => {
          hook = fn;
          return {
            dispose: async () => {
              disposed = true;
            },
          };
        },
      },
    } as never as Plugin.Context;
    const dispose = await setupGuardHooks(ctx);
    assert.equal(disposed, false);
    await dispose();
    assert.equal(disposed, true);
    // After disposal the captured listener still exists in this mock, but the
    // plugin no longer holds a live registration; a compliant host stops
    // delivering events once dispose resolves.
    assert.equal(typeof hook, 'function');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

// ------------------------------------------------------- settled decisions

const accepted = `### SB-0001 · 2026-01-01 · Use a native button
**Status:** accepted
**Decision:** Use a native button.
`;

const proposed = `### SB-0002 · 2026-01-02 · Try a div
**Status:** proposed
**Decision:** Use a div.
`;

const writeDecisionLog = async (root: string, body: string): Promise<void> => {
  await mkdir(join(root, 'spec/decisions'), { recursive: true });
  await writeFile(join(root, 'spec/decisions/DECISIONS.md'), body);
};

const decisionHarness = async (root: string, body: string) => {
  await writeDecisionLog(root, body);
  return capture(setupDecisionGuardHooks, root);
};

test('decision guard blocks a write that drops a settled decision', async () => {
  const root = await tmpProject('sketchbook-plugin-dec-');
  try {
    const harness = await decisionHarness(root, `# Decisions\n\n${accepted}\n${proposed}`);
    await rejectsGuard(
      harness,
      'write',
      { file_path: join(root, 'spec/decisions/DECISIONS.md'), content: `# Decisions\n\n${proposed}` },
      /settled decisions stay settled.*SB-0001/is,
    );
    // The file on disk is untouched: the guard fires before the tool runs.
    const onDisk = await readFile(join(root, 'spec/decisions/DECISIONS.md'), 'utf8');
    assert.match(onDisk, /SB-0001/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('decision guard allows writes that keep settled entries and add new ones', async () => {
  const root = await tmpProject('sketchbook-plugin-dec-keep-');
  try {
    const harness = await decisionHarness(root, `# Decisions\n\n${accepted}\n${proposed}`);
    await harness.hook({
      tool: 'write',
      input: {
        file_path: join(root, 'spec/decisions/DECISIONS.md'),
        content: `# Decisions\n\n${accepted}\n${proposed}\n### SB-0003 · 2026-03-01 · New\n**Status:** proposed\n**Decision:** New.\n`,
      },
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('decision guard blocks rewording a settled entry and allows appending after it', async () => {
  const root = await tmpProject('sketchbook-plugin-dec-edit-');
  try {
    const harness = await decisionHarness(root, `# Decisions\n\n${accepted}\n${proposed}`);
    const decisionPath = join(root, 'spec/decisions/DECISIONS.md');
    await rejectsGuard(
      harness,
      'edit',
      {
        file_path: decisionPath,
        old_string: '**Decision:** Use a native button.',
        new_string: '**Decision:** Use a div.',
      },
      /SB-0001/,
    );
    // Appending a whole new entry after a settled one is the sanctioned flow.
    await harness.hook({
      tool: 'edit',
      input: {
        file_path: decisionPath,
        old_string: '**Decision:** Use a native button.',
        new_string: '**Decision:** Use a native button.\n### SB-0003 · 2026-03-01 · New\n',
      },
    });
    // Proposed entries may still be reworded freely.
    await harness.hook({
      tool: 'edit',
      input: {
        file_path: decisionPath,
        old_string: '**Decision:** Use a div.',
        new_string: '**Decision:** Use a span.',
      },
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('decision guard reads the structured edits form and resolves path aliases', async () => {
  const root = await tmpProject('sketchbook-plugin-dec-edits-');
  try {
    const harness = await decisionHarness(root, `# Decisions\n\n${accepted}`);
    // The `edits` array form (patch-style tools) is inspected too.
    await rejectsGuard(
      harness,
      'patch',
      {
        file_path: join(root, 'spec/decisions/DECISIONS.md'),
        edits: [{ oldString: '**Decision:** Use a native button.', newString: 'gone' }],
      },
      /SB-0001/,
    );
    // Non-canonical spellings that resolve to the decision file are guarded.
    await rejectsGuard(
      harness,
      'edit',
      {
        file_path: join(root, 'spec', 'decisions', '..', 'decisions', 'DECISIONS.md'),
        old_string: '**Decision:** Use a native button.',
        new_string: 'gone',
      },
      /SB-0001/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("decision guard reads OpenCode's camelCase edit fields and leaves the file untouched", async () => {
  const root = await tmpProject('sketchbook-plugin-dec-camel-');
  try {
    const harness = await decisionHarness(root, `# Decisions\n\n${accepted}`);
    const decisionPath = join(root, 'spec/decisions/DECISIONS.md');
    await rejectsGuard(
      harness,
      'edit',
      {
        path: decisionPath,
        oldString: '**Decision:** Use a native button.',
        newString: '**Decision:** Use a div.',
      },
      /SB-0001/,
    );
    // A same-meaning reword is still a change to a settled entry.
    await rejectsGuard(
      harness,
      'edit',
      {
        path: decisionPath,
        oldString: '**Decision:** Use a native button.',
        newString: '**Decision:** Use the native button element.',
      },
      /SB-0001/,
    );
    // The guard runs before the tool executes, so the settled entry is intact.
    const onDisk = await readFile(decisionPath, 'utf8');
    assert.match(onDisk, /SB-0001/);
    assert.match(onDisk, /\*\*Decision:\*\* Use a native button\./);
    // Appending a whole new entry through the same field spellings is allowed.
    await harness.hook({
      tool: 'edit',
      input: {
        path: decisionPath,
        oldString: '**Decision:** Use a native button.',
        newString:
          '**Decision:** Use a native button.\n### SB-0002 · 2026-01-02 · New\n**Status:** proposed\n**Decision:** New.\n',
      },
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('decision guard ignores other paths, other tools, and a missing log', async () => {
  const root = await tmpProject('sketchbook-plugin-dec-other-');
  try {
    const harness = await capture(setupDecisionGuardHooks, root);
    // No DECISIONS.md exists yet: nothing to protect, nothing to throw.
    await harness.hook({
      tool: 'write',
      input: { file_path: join(root, 'spec/decisions/DECISIONS.md'), content: 'x' },
    });
    await writeDecisionLog(root, `# Decisions\n\n${accepted}`);
    // Same basename outside the project is not the decision file.
    await harness.hook({
      tool: 'write',
      input: {
        file_path: join(root, 'other', 'spec', 'decisions', 'DECISIONS.md'),
        content: 'x',
      },
    });
    // Non-file tools are not intercepted even on the decision path.
    await harness.hook({
      tool: 'bash',
      input: { command: 'cat spec/decisions/DECISIONS.md' },
    });
    // Non-destructive edit shapes (no old_string) pass through.
    await harness.hook({
      tool: 'edit',
      input: { file_path: join(root, 'spec/decisions/DECISIONS.md'), new_string: '### SB-0009 · New\n' },
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
