import { relative, resolve } from 'node:path';
import { isWithin } from './paths.js';
export const PROTECTED_PATH_PATTERNS = [
    'generated/**',
    'src/components/*/*.styles.ts',
    'src/index.ts',
    'spec/tokens/foundation/**',
    'spec/tokens/interface.json',
];
const escapeRegex = (value) => value.replace(/[.+^${}()|[\]\\]/g, '\\$&');
const matchPattern = (path, pattern) => {
    const source = escapeRegex(pattern)
        .replaceAll('**', '\u0000')
        .replaceAll('*', '[^/]*')
        .replaceAll('\u0000', '.*');
    return new RegExp(`^${source}$`).test(path);
};
const normalizePath = (value) => value.replaceAll('\\', '/');
export function inspectProtectedPath(root, target) {
    if (!isWithin(root, target))
        return { protected: false };
    const relativePath = normalizePath(relative(resolve(root), resolve(target)));
    for (const pattern of PROTECTED_PATH_PATTERNS) {
        if (matchPattern(relativePath, pattern))
            return { protected: true, pattern };
    }
    return { protected: false };
}
export function isProtectedPath(root, target) {
    return inspectProtectedPath(root, target).protected;
}
