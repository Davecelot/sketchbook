import { relative, resolve } from 'node:path';
import { isWithin } from './paths.mjs';

export const PROTECTED_PATH_PATTERNS = [
  'generated/**',
  'src/components/*/*.styles.ts',
  'src/index.ts',
  'spec/tokens/foundation/**',
  'spec/tokens/interface.json',
] as const;

export interface ProtectedPath {
  protected: boolean;
  pattern?: string;
}

const escapeRegex = (value: string): string => value.replace(/[.+^${}()|[\]\\]/g, '\\$&');

const matchPattern = (path: string, pattern: string): boolean => {
  const source = escapeRegex(pattern)
    .replaceAll('**', '\u0000')
    .replaceAll('*', '[^/]*')
    .replaceAll('\u0000', '.*');
  return new RegExp(`^${source}$`).test(path);
};

const normalizePath = (value: string): string => value.replaceAll('\\', '/');

export function inspectProtectedPath(root: string, target: string): ProtectedPath {
  if (!isWithin(root, target)) return { protected: false };
  const relativePath = normalizePath(relative(resolve(root), resolve(target)));
  for (const pattern of PROTECTED_PATH_PATTERNS) {
    if (matchPattern(relativePath, pattern)) return { protected: true, pattern };
  }
  return { protected: false };
}

export function isProtectedPath(root: string, target: string): boolean {
  return inspectProtectedPath(root, target).protected;
}
