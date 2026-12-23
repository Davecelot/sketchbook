import { type ResolvedEngine } from './engine.js';
import { type Envelope } from './envelope.js';
export interface RunOptions {
    root: string;
    command: string;
    subcommand?: string;
    args?: string[];
    options?: Record<string, string | boolean | undefined>;
    dryRun?: boolean;
    signal?: AbortSignal;
    onLine?: (line: string, source: 'stdout' | 'stderr') => void;
    timeoutMs?: number;
    maxOutputBytes?: number;
}
export interface RunResult {
    engine: ResolvedEngine;
    envelope: Envelope;
}
export declare const RUN_ERROR_CODES: {
    readonly cancelled: "SKETCHBOOK_CANCELLED";
    readonly timeout: "SKETCHBOOK_TIMEOUT";
    readonly outputLimit: "SKETCHBOOK_OUTPUT_LIMIT";
};
export interface RunError extends Error {
    readonly code?: (typeof RUN_ERROR_CODES)[keyof typeof RUN_ERROR_CODES];
}
export declare const KILL_GRACE_MS = 2000;
export declare const SPAWN_OPTIONS: {
    shell: false;
};
export declare function buildArgv(command: string, subcommand: string | undefined, args?: string[], options?: Record<string, string | boolean | undefined>, dryRun?: boolean): string[];
export declare function runSketchbook(options: RunOptions): Promise<RunResult>;
