export class CliError extends Error {
    command;
    exitCode;
    stderr;
    code = 'SKETCHBOOK_CLI_ERROR';
    constructor(command, exitCode, stderr, message) {
        super(message);
        this.command = command;
        this.exitCode = exitCode;
        this.stderr = stderr;
    }
}
export function parseEnvelope(text, command) {
    const trimmed = text.trim();
    if (!trimmed) {
        throw new CliError(command, null, '', 'empty response from sketchbook CLI');
    }
    try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed.ok !== 'boolean' || parsed.command !== command) {
            throw new CliError(command, null, trimmed, 'invalid envelope shape from sketchbook CLI');
        }
        return parsed;
    }
    catch (err) {
        throw new CliError(command, null, trimmed, `failed to parse sketchbook CLI response: ${err instanceof Error ? err.message : String(err)}`);
    }
}
