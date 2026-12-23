import type { JsonSchema } from "effect";
import { commandInputSchema as coreCommandInputSchema } from "../core/schema.js";
import type { ManifestCommand } from "../shared/manifest.js";

export type ToolInputSchema = JsonSchema.JsonSchema;

export function commandInputSchema(command: ManifestCommand): ToolInputSchema {
  return coreCommandInputSchema(command) as ToolInputSchema;
}
