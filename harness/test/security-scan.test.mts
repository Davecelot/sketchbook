import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT, sourceRepoOnly } from './helpers.mjs';

const SCAN = join(ROOT, 'harness/templates/agent-catalog/security-guardian/scripts/security-scan.sh');
const FAKE_KEY = 'AbCdEf0123456789ghIJkl';
const config = (file: string | null): string => `{\n  "prefix": "sb",\n  "adapters": {\n    "design": {\n      "tool": "figma",\n      "file": ${JSON.stringify(file)}\n    }\n  }\n}\n`;

test('the security scan reports an added design file key by path and line, never by value, and stays quiet on null', { skip: sourceRepoOnly.skip || (spawnSync('bash', ['--version']).status === 0 ? false : 'needs bash') }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'sketchbook-security-scan-'));
  try {
    const git = (...args: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd: dir, encoding: 'utf8' });
    const scan = (): string => execFileSync('bash', [SCAN], { cwd: dir, encoding: 'utf8' });
    git('init', '-q');
    mkdirSync(join(dir, 'generated/design'), { recursive: true });
    writeFileSync(join(dir, 'harness.config.json'), config(null));
    writeFileSync(join(dir, 'generated/design/stamp.json'), '{"file":null}\n');
    git('add', '-A');
    git('commit', '-qm', 'base');

    writeFileSync(join(dir, 'harness.config.json'), config(FAKE_KEY));
    writeFileSync(join(dir, 'generated/design/stamp.json'), `{"file":"${FAKE_KEY}"}\n`);
    git('add', '-A');
    const flagged = scan();
    assert.match(flagged, /design file key added/);
    assert.match(flagged, /^ {4}harness\.config\.json:6$/m);
    assert.match(flagged, /^ {4}generated\/design\/stamp\.json:1$/m);
    assert.ok(!flagged.includes(FAKE_KEY), 'the key value is never printed');

    writeFileSync(join(dir, 'harness.config.json'), config(null).replace('"sb"', '"acme"'));
    writeFileSync(join(dir, 'generated/design/stamp.json'), '{"file":null}\n');
    git('add', '-A');
    assert.match(scan(), /no design file key added/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
