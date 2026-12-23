import { spawnSync } from 'node:child_process';
export const NODE_ERROR_CODES = {
    notFound: 'SKETCHBOOK_NODE_NOT_FOUND',
};
export class NodeExecutableError extends Error {
    code = NODE_ERROR_CODES.notFound;
    constructor(message) {
        super(message);
    }
}
export const NODE_PROBE_TIMEOUT_MS = 5_000;
const defaultProbe = (candidate) => {
    const result = spawnSync(candidate, ['-e', '0'], {
        shell: false,
        encoding: 'utf8',
        timeout: NODE_PROBE_TIMEOUT_MS,
        stdio: 'ignore',
    });
    return { status: result.status, ...(result.error ? { error: result.error } : {}) };
};
export function createNodeExecutableResolver(options = {}) {
    const { probe = defaultProbe, execPath = process.execPath, platform = process.platform, extraCandidates = [], } = options;
    let cached;
    const candidates = () => {
        const list = [execPath, ...extraCandidates];
        list.push(platform === 'win32' ? 'node.exe' : 'node');
        return [...new Set(list.filter((candidate) => Boolean(candidate)))];
    };
    const resolver = {
        resolve() {
            if (cached)
                return cached;
            const tried = [];
            for (const candidate of candidates()) {
                const { status, error } = probe(candidate);
                if (status === 0 && !error) {
                    cached = candidate;
                    return candidate;
                }
                tried.push(candidate);
            }
            throw new NodeExecutableError(`No Node.js executable found to run the Sketchbook engine (tried: ${tried.join(', ') || 'no candidates'}). Install Node.js or run the Sketchbook plugin under Node.`);
        },
        reset() {
            cached = undefined;
        },
    };
    return resolver;
}
export const nodeExecutable = createNodeExecutableResolver();
export function resolveNodeExecutable() {
    return nodeExecutable.resolve();
}
export function resetNodeExecutableCache() {
    nodeExecutable.reset();
}
