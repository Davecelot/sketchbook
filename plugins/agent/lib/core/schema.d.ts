import type { ManifestCommand } from './manifest.js';
export interface ToolInputSchema {
    type?: string | string[];
    enum?: unknown[];
    items?: ToolInputSchema;
    properties?: Record<string, ToolInputSchema>;
    required?: string[];
    additionalProperties?: boolean;
    description?: string;
}
export declare function commandInputSchema(command: ManifestCommand): ToolInputSchema;
