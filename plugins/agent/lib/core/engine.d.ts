export interface ResolvedEngine {
    source: 'project' | 'bundled';
    path: string;
    version: string;
}
export declare function resolveEngine(root: string): ResolvedEngine;
