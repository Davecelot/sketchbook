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

export class CliError extends Error {
  readonly code = "SKETCHBOOK_CLI_ERROR";
  constructor(
    readonly command: string,
    readonly exitCode: number | null,
    readonly stderr: string,
    message: string,
  ) {
    super(message);
  }
}

export function parseEnvelope(text: string, command: string): Envelope {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new CliError(command, null, "", "empty response from sketchbook CLI");
  }
  try {
    const parsed = JSON.parse(trimmed) as Envelope;
    if (typeof parsed.ok !== "boolean" || parsed.command !== command) {
      throw new CliError(command, null, trimmed, "invalid envelope shape from sketchbook CLI");
    }
    return parsed;
  } catch (err) {
    throw new CliError(
      command,
      null,
      trimmed,
      `failed to parse sketchbook CLI response: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}
