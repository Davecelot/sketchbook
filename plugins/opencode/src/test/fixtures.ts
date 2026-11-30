import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const STUB_ENGINE_VERSION = "0.0.0-test";

export interface StubOptions {
  exitCode?: number;
  delayMs?: number;
  outputBytes?: number;
}

const stubCliSource = ({ exitCode = 0, delayMs = 0, outputBytes = 0 }: StubOptions): string => {
  const exitLine = exitCode === 0 ? "" : `  process.exitCode = ${exitCode};\n`;
  const delayLine = delayMs === 0 ? "" : `  await new Promise((resolve) => setTimeout(resolve, ${delayMs}));\n`;
  const successCondition = outputBytes === 0 ? `command === "capabilities" && json` : "true";
  const successOutput =
    outputBytes === 0
      ? `  process.stdout.write(
    JSON.stringify({
      ok: true,
      command: "capabilities",
      changed: [],
      warnings: [],
      errors: [],
      next: null,
      data: {
        protocolVersion: "1.0.0",
        envelopeVersion: 1,
        engine: { name: "@usesketchbook/cli", version: "${STUB_ENGINE_VERSION}" },
        groups: {},
        commands: [],
      },
    }),
  );
`
      : `  process.stdout.write("x".repeat(${outputBytes}));
`;
  return `#!/usr/bin/env node
const [, , command, ...rest] = process.argv;
const json = rest.includes("--json");
${delayLine}if (${successCondition}) {
${successOutput}${exitLine}} else {
  process.exitCode = 1;
}
`;
};

/**
 * Creates a temporary project with a minimal installed Sketchbook CLI stub.
 * The stub is enough for engine resolution and envelope plumbing tests without
 * depending on the published package or the current checkout.
 */
export async function makeEngineProject(
  prefix = "sketchbook-plugin-",
  options: StubOptions = {},
): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  const engineDir = join(dir, "node_modules", "@usesketchbook", "cli");
  await mkdir(join(engineDir, "harness"), { recursive: true });
  await writeFile(
    join(engineDir, "package.json"),
    JSON.stringify({ name: "@usesketchbook/cli", version: STUB_ENGINE_VERSION, private: true }),
  );
  await writeFile(join(engineDir, "harness", "cli.mjs"), stubCliSource(options));
  await writeFile(
    join(dir, "package.json"),
    JSON.stringify({
      name: "test-project",
      dependencies: { "@usesketchbook/cli": `^${STUB_ENGINE_VERSION}` },
    }),
  );
  return dir;
}
