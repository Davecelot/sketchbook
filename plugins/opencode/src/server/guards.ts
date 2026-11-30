import { isAbsolute, relative, resolve } from "node:path";

// Provider-neutral generated-file policy shared by client adapters.
// The paths mirror the project guidance: these outputs are rebuilt by Sketchbook.
export const PROTECTED_PATH_PATTERNS = [
  "generated/**",
  "src/components/*/*.styles.ts",
  "src/index.ts",
  "spec/tokens/foundation/**",
  "spec/tokens/interface.json",
] as const;

export interface ProtectedPath {
  protected: boolean;
  pattern?: string;
}

const escapeRegex = (value: string): string => value.replace(/[.+^${}()|[\]\\]/g, "\\$&");

const matchPattern = (path: string, pattern: string): boolean => {
  const source = escapeRegex(pattern)
    .replaceAll("**", "\u0000")
    .replaceAll("*", "[^/]*")
    .replaceAll("\u0000", ".*");
  return new RegExp(`^${source}$`).test(path);
};

const normalizePath = (value: string): string => value.replaceAll("\\", "/");

function isWithin(root: string, target: string): boolean {
  const rel = relative(resolve(root), resolve(target));
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

/**
 * Whether a project-relative path is protected generated output.
 *
 * Paths outside the project are not protected by this guard; they are handled by
 * OpenCode's own external-directory boundary.
 */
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
