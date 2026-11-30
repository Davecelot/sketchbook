// Shared, standalone copy of the CLI capabilities manifest types.
// Keeping this file independent of deep CLI imports lets the plugin validate
// manifests from bundled and project engines without assuming their layout.

export interface ManifestOption {
  type: "boolean" | "string";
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
  risk?: ManifestCommand["risk"];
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
  risk?: "read" | "write" | "delete" | "external-write" | "install" | "upgrade" | "privileged";
  dryRun?: boolean;
  interactiveOnly?: boolean;
  project?: boolean;
  subcommands?: ManifestSubcommand[];
}

export interface CapabilitiesManifest {
  protocolVersion: string;
  envelopeVersion: number;
  engine: { name: string; version: string };
  groups: Record<string, string>;
  commands: ManifestCommand[];
}

export const AUTOMATION_PROTOCOL_VERSION = "1.0.0";
export const ENVELOPE_VERSION = 1;

export function validateManifest(value: unknown): CapabilitiesManifest {
  const manifest = value as Partial<CapabilitiesManifest>;
  if (manifest.protocolVersion !== AUTOMATION_PROTOCOL_VERSION) {
    throw new CompatibilityError(
      `unsupported automation protocol version ${manifest.protocolVersion ?? "missing"}; expected ${AUTOMATION_PROTOCOL_VERSION}`,
    );
  }
  if (manifest.envelopeVersion !== ENVELOPE_VERSION) {
    throw new CompatibilityError(
      `unsupported envelope version ${manifest.envelopeVersion ?? "missing"}; expected ${ENVELOPE_VERSION}`,
    );
  }
  if (!manifest.engine?.name || !manifest.engine?.version) {
    throw new CompatibilityError("manifest missing engine name or version");
  }
  if (!Array.isArray(manifest.commands)) {
    throw new CompatibilityError("manifest commands must be an array");
  }
  return value as CapabilitiesManifest;
}

export class CompatibilityError extends Error {
  readonly code = "SKETCHBOOK_INCOMPATIBLE_MANIFEST";
}
