import { spawnSync } from "node:child_process";

/**
 * Resolves the Node.js executable used to run the Sketchbook engine.
 *
 * The plugin runs inside the OpenCode host, where `process.execPath` may be
 * the host binary rather than Node, so it can never be trusted blindly: every
 * candidate is probed once with `-e 0` and the first binary that behaves like
 * Node wins. The resolution is cached for the process lifetime.
 */

export const NODE_ERROR_CODES = {
  notFound: "SKETCHBOOK_NODE_NOT_FOUND",
} as const;

export class NodeExecutableError extends Error {
  readonly code = NODE_ERROR_CODES.notFound;
  constructor(message: string) {
    super(message);
  }
}

/** Probe timeout: a Node-like runner answers `-e 0` immediately. */
export const NODE_PROBE_TIMEOUT_MS = 5_000;

export interface NodeProbeResult {
  status: number | null;
  error?: Error;
}

export type NodeProbe = (candidate: string) => NodeProbeResult;

const defaultProbe: NodeProbe = (candidate) => {
  const result = spawnSync(candidate, ["-e", "0"], {
    shell: false,
    encoding: "utf8",
    timeout: NODE_PROBE_TIMEOUT_MS,
    stdio: "ignore",
  });
  return { status: result.status, ...(result.error ? { error: result.error } : {}) };
};

export interface NodeResolverOptions {
  /** Replaces the `-e 0` spawnSync probe (tests inject a fake). */
  probe?: NodeProbe;
  /** Defaults to `process.execPath`; only probed, never trusted. */
  execPath?: string;
  platform?: string;
  /** Extra PATH candidates probed before the platform default. */
  extraCandidates?: string[];
}

export interface NodeExecutableResolver {
  /** Returns the resolved executable, throwing NodeExecutableError if none. */
  resolve(): string;
  /** Clears the cache (tests). */
  reset(): void;
}

export function createNodeExecutableResolver(
  options: NodeResolverOptions = {},
): NodeExecutableResolver {
  const {
    probe = defaultProbe,
    execPath = process.execPath,
    platform = process.platform,
    extraCandidates = [],
  } = options;

  let cached: string | undefined;

  const candidates = (): string[] => {
    const list = [execPath, ...extraCandidates];
    list.push(platform === "win32" ? "node.exe" : "node");
    return [...new Set(list.filter((candidate): candidate is string => Boolean(candidate)))];
  };

  const resolver: NodeExecutableResolver = {
    resolve(): string {
      if (cached) return cached;
      const tried: string[] = [];
      for (const candidate of candidates()) {
        const { status, error } = probe(candidate);
        if (status === 0 && !error) {
          cached = candidate;
          return candidate;
        }
        tried.push(candidate);
      }
      throw new NodeExecutableError(
        `No Node.js executable found to run the Sketchbook engine (tried: ${tried.join(", ") || "no candidates"}). Install Node.js or run the Sketchbook plugin under Node.`,
      );
    },
    reset(): void {
      cached = undefined;
    },
  };
  return resolver;
}

/** Process-wide resolver used by the runner and capability loading. */
export const nodeExecutable = createNodeExecutableResolver();

export function resolveNodeExecutable(): string {
  return nodeExecutable.resolve();
}

export function resetNodeExecutableCache(): void {
  nodeExecutable.reset();
}
