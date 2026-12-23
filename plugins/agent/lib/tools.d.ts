import { type CapabilitiesManifest } from "./core/manifest.js";
import { AllowlistError } from "./allowlist.js";
export declare const SOURCE_ROOTS: string[];
export interface ToolResult {
    content: string;
    isError?: boolean;
}
export declare function loadManifest(root: string): Promise<CapabilitiesManifest>;
export declare function listTools(manifest: CapabilitiesManifest): {
    name: "sketchbook_status" | "sketchbook_doctor" | "sketchbook_check" | "sketchbook_list" | "sketchbook_measure" | "sketchbook_audit_css" | "sketchbook_audit_page" | "sketchbook_generate" | "sketchbook_add";
    description: string;
    inputSchema: import("./core/schema.js").ToolInputSchema;
}[];
export declare function callTool(rootInput: string, name: string, rawInput: unknown): Promise<ToolResult>;
export declare function sourceFingerprint(root: string): string;
export { AllowlistError };
