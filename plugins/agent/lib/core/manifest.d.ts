export type CommandRisk = 'read' | 'write' | 'delete' | 'external-write' | 'install' | 'upgrade' | 'privileged';
export interface ManifestOption {
    type: 'boolean' | 'string';
    description: string;
    value?: string;
    short?: string;
}
export interface ManifestArg {
    name: string;
    required: boolean;
    variadic?: boolean;
    description: string;
}
export interface ManifestSubcommand {
    name: string;
    usage: string;
    summary: string;
    mutates: boolean;
    risk?: CommandRisk;
    examples: string[];
}
export interface ManifestCommand {
    name: string;
    group: string;
    summary: string;
    usage: string;
    args: ManifestArg[];
    options: Record<string, ManifestOption>;
    examples: string[];
    mutates: boolean;
    risk?: CommandRisk;
    dryRun?: boolean;
    interactiveOnly?: boolean;
    project?: boolean;
    subcommands?: ManifestSubcommand[];
}
export interface CapabilitiesManifest {
    protocolVersion: string;
    envelopeVersion: number;
    engine: {
        name: string;
        version: string;
    };
    groups: Record<string, string>;
    commands: ManifestCommand[];
}
export declare const AUTOMATION_PROTOCOL_VERSION = "1.0.0";
export declare const ENVELOPE_VERSION = 1;
export declare const COMMAND_RISKS: readonly CommandRisk[];
export declare class CompatibilityError extends Error {
    readonly code = "SKETCHBOOK_INCOMPATIBLE_MANIFEST";
}
export declare function validateManifest(value: unknown): CapabilitiesManifest;
export declare function operationMutates(command: ManifestCommand, subcommand?: string): boolean;
export declare function findCommand(manifest: CapabilitiesManifest, command: string, subcommand?: string): ManifestCommand;
export declare function allowedFlags(command: ManifestCommand): Set<string>;
