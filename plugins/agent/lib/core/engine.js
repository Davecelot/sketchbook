import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
export function resolveEngine(root) {
    const project = resolveProjectEngine(root);
    if (project)
        return project;
    return resolveBundledEngine();
}
function resolveProjectEngine(root) {
    const packageJson = join(root, 'package.json');
    if (!existsSync(packageJson))
        return undefined;
    try {
        const req = createRequire(packageJson);
        const cliPath = req.resolve('@usesketchbook/cli/harness/cli.mjs');
        return { source: 'project', path: cliPath, version: manifestVersion(cliPath) };
    }
    catch {
        return undefined;
    }
}
function resolveBundledEngine() {
    const req = createRequire(import.meta.url);
    const cliPath = req.resolve('@usesketchbook/cli/harness/cli.mjs');
    return { source: 'bundled', path: cliPath, version: manifestVersion(cliPath) };
}
function manifestVersion(cliPath) {
    const manifestPath = join(dirname(cliPath), '..', 'package.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    if (!manifest.version) {
        throw new Error(`Sketchbook CLI manifest at ${manifestPath} has no version`);
    }
    return manifest.version;
}
