import { spawnSync } from 'node:child_process';

export const NODE_ERROR_CODES = {
  notFound: 'SKETCHBOOK_NODE_NOT_FOUND',
} as const;

export class NodeExecutableError extends Error {
  readonly code = NODE_ERROR_CODES.notFound;
  constructor(message: string) {
    super(message);
  }
}

export const NODE_PROBE_TIMEOUT_MS = 5_000;

export interface NodeProbeResult {
  status: number | null;
  error?: Error;
}

export type NodeProbe = (candidate: string) => NodeProbeResult;

const defaultProbe: NodeProbe = (candidate) => {
  const result = spawnSync(candidate, ['-e', '0'], {
    shell: false,
    encoding: 'utf8',
    timeout: NODE_PROBE_TIMEOUT_MS,
    stdio: 'ignore',
  });
  return { status: result.status, ...(result.error ? { error: result.error } : {}) };
};

export interface NodeResolverOptions {
  probe?: NodeProbe;
  execPath?: string;
  platform?: string;
  extraCandidates?: string[];
}

export interface NodeExecutableResolver {
  resolve(): string;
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
    list.push(platform === 'win32' ? 'node.exe' : 'node');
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
        `No Node.js executable found to run the Sketchbook engine (tried: ${tried.join(', ') || 'no candidates'}). Install Node.js or run the Sketchbook plugin under Node.`,
      );
    },
    reset(): void {
      cached = undefined;
    },
  };
  return resolver;
}

export const nodeExecutable = createNodeExecutableResolver();

export function resolveNodeExecutable(): string {
  return nodeExecutable.resolve();
}

export function resetNodeExecutableCache(): void {
  nodeExecutable.reset();
}
