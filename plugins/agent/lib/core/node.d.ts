export declare const NODE_ERROR_CODES: {
    readonly notFound: "SKETCHBOOK_NODE_NOT_FOUND";
};
export declare class NodeExecutableError extends Error {
    readonly code: "SKETCHBOOK_NODE_NOT_FOUND";
    constructor(message: string);
}
export declare const NODE_PROBE_TIMEOUT_MS = 5000;
export interface NodeProbeResult {
    status: number | null;
    error?: Error;
}
export type NodeProbe = (candidate: string) => NodeProbeResult;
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
export declare function createNodeExecutableResolver(options?: NodeResolverOptions): NodeExecutableResolver;
export declare const nodeExecutable: NodeExecutableResolver;
export declare function resolveNodeExecutable(): string;
export declare function resetNodeExecutableCache(): void;
