import { realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
export function isWithin(root, target) {
    const rel = relative(resolve(root), resolve(target));
    return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}
export function existingRealpath(path) {
    try {
        return realpathSync(path);
    }
    catch (error) {
        const code = error.code;
        if (code !== 'ENOENT' && code !== 'ENOTDIR')
            throw error;
        const parent = dirname(path);
        if (parent === path)
            throw error;
        return join(existingRealpath(parent), relative(parent, path));
    }
}
export function canonicalRoot(root) {
    return realpathSync(resolve(root));
}
export function resolveInside(root, target) {
    const realRoot = canonicalRoot(root);
    const resolved = resolve(realRoot, target);
    const physical = existingRealpath(resolved);
    if (!isWithin(realRoot, physical)) {
        throw new PathEscapeError(target);
    }
    const fromRoot = relative(realRoot, physical);
    if (fromRoot.split(sep).includes('..')) {
        throw new PathEscapeError(target);
    }
    return physical;
}
export class PathEscapeError extends Error {
    target;
    code = 'SKETCHBOOK_PATH_ESCAPE';
    constructor(target) {
        super(`path escapes the workspace: ${target}`);
        this.target = target;
    }
}
