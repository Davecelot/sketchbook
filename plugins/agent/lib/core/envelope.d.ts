export interface EnvelopeIssue {
    file: string | null;
    msg: string;
    fix: string | null;
    token?: string;
    check?: string;
}
export interface Envelope {
    ok: boolean;
    command: string;
    changed: string[];
    warnings: (string | EnvelopeIssue)[];
    errors: EnvelopeIssue[];
    next: string | null;
    data?: unknown;
}
export declare class CliError extends Error {
    readonly command: string;
    readonly exitCode: number | null;
    readonly stderr: string;
    readonly code = "SKETCHBOOK_CLI_ERROR";
    constructor(command: string, exitCode: number | null, stderr: string, message: string);
}
export declare function parseEnvelope(text: string, command: string): Envelope;
