import type { Envelope } from './envelope.js';
import type { ResolvedEngine } from './engine.js';
export interface OperationIdentity {
    root: string;
    engine: {
        path: string;
        version: string;
    };
    command: string;
    subcommand?: string;
    args: string[];
    options: Record<string, string | boolean>;
    dryRun: boolean;
}
export type PreviewStatus = 'pending' | 'applying' | 'applied' | 'stale' | 'failed';
export interface PreviewRecord {
    readonly id: string;
    readonly createdAt: string;
    status: PreviewStatus;
    readonly identity: OperationIdentity;
    readonly fingerprint: string;
    readonly plan: Envelope;
}
export declare function stableStringify(value: unknown): string;
export declare function operationIdentity(input: {
    root: string;
    command: string;
    subcommand?: string;
    args?: string[];
    options?: Record<string, string | boolean | undefined>;
}, engine: ResolvedEngine, dryRun: boolean): OperationIdentity;
export declare function fingerprintOperation(identity: OperationIdentity, plan: Envelope): string;
export declare function fingerprintText(value: string): string;
export declare function setPreviewStoreLimit(limit: number): void;
export declare function resetPreviewStore(): void;
export declare function previewStoreLimitValue(): number;
export declare function rememberPreview(record: PreviewRecord): void;
export declare function getPreview(operationID: string): PreviewRecord | undefined;
export declare function createPreviewRecord(identity: OperationIdentity, plan: Envelope, fingerprint?: string): PreviewRecord;
export declare class StalePreviewError extends Error {
    readonly code = "SKETCHBOOK_STALE_PREVIEW";
    constructor(message: string);
}
