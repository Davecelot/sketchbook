import { type CapabilitiesManifest, type ManifestCommand } from "./core/manifest.js";
export declare const READ_COMMANDS: readonly ["status", "doctor", "check", "list", "measure", "audit-css", "audit-page"];
export declare const WRITE_COMMANDS: readonly ["generate", "add"];
export declare const TOOL_NAMES: readonly ["sketchbook_status", "sketchbook_doctor", "sketchbook_check", "sketchbook_list", "sketchbook_measure", "sketchbook_audit_css", "sketchbook_audit_page", "sketchbook_generate", "sketchbook_add"];
export type ToolName = (typeof TOOL_NAMES)[number];
export declare const EXCLUDED_COMMANDS: readonly ["approve", "remove", "upgrade", "publish", "git", "shell"];
export declare const READ_BLOCKED_OPTIONS: Record<string, readonly string[]>;
export declare class AllowlistError extends Error {
    readonly code = "SKETCHBOOK_COMMAND_REJECTED";
    constructor(message: string);
}
export declare function commandForTool(tool: string): string;
export declare function isWriteTool(tool: string): boolean;
export declare function rejectExcluded(command: string): void;
export interface NormalizedCall {
    command: ManifestCommand;
    args: string[];
    options: Record<string, string | boolean | undefined>;
    dryRun: boolean;
}
export declare function normalizeCall(root: string, manifest: CapabilitiesManifest, tool: string, input: Record<string, unknown>): NormalizedCall;
