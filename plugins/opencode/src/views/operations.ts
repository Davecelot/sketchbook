/**
 * Shared view sources for the Sketchbook TUI routes and the experimental
 * Desktop UI. Pure formatters over RPC results (plain records): no host APIs,
 * no engine access, no I/O. Both surfaces render the same text so a workflow
 * reads the same everywhere; the TUI presents lines in dialogs and the
 * Desktop panel renders the same lines as a read-only view.
 */

export interface StatusOperationView {
  operationID: string;
  command: string;
  status: string;
  startedAt?: string;
  finishedAt?: string;
  progressCount?: number;
}

export interface StatusOverviewInput {
  engine?: { name?: string; version?: string } | null;
  protocolVersion?: string;
  envelopeVersion?: number;
  commandCount?: number;
  operations?: StatusOperationView[];
}

/** The status overview: engine, protocol, command surface, recent operations. */
export function formatStatusOverview(input: StatusOverviewInput): string[] {
  const lines: string[] = [];
  const engine = input.engine;
  if (engine?.name) {
    lines.push(`Engine: ${engine.name}${engine.version ? `@${engine.version}` : ""}`);
  } else {
    lines.push("Engine: not detected");
  }
  if (input.protocolVersion) lines.push(`Protocol: v${input.protocolVersion}`);
  if (input.envelopeVersion !== undefined) lines.push(`Envelope: v${input.envelopeVersion}`);
  if (input.commandCount !== undefined) lines.push(`Commands: ${input.commandCount}`);

  const operations = input.operations ?? [];
  if (operations.length === 0) {
    lines.push("Operations: none in this session");
  } else {
    lines.push(`Operations (${operations.length}):`);
    for (const operation of operations.slice(-8)) {
      lines.push(...formatOperationProgress(operation).map((line) => `  ${line}`));
    }
  }
  return lines;
}

const PROGRESS_BAR_WIDTH = 12;

/** One operation's progress view: identity, status, and a coarse progress meter. */
export function formatOperationProgress(operation: StatusOperationView): string[] {
  const lines = [`${operation.command} · ${operation.operationID}`];
  lines.push(`Status: ${operation.status}`);
  const count = operation.progressCount ?? 0;
  if (operation.status === "running") {
    const filled = Math.min(PROGRESS_BAR_WIDTH, count);
    const meter = `${"█".repeat(filled)}${"·".repeat(PROGRESS_BAR_WIDTH - filled)}`;
    lines.push(`Progress: ${meter} (${count} line${count === 1 ? "" : "s"})`);
  } else if (count > 0) {
    lines.push(`Progress: ${count} line${count === 1 ? "" : "s"} of output`);
  }
  if (operation.finishedAt) lines.push(`Finished: ${operation.finishedAt}`);
  return lines;
}

export interface PreviewPlanView {
  ok?: boolean;
  command?: string;
  changed?: unknown[];
  warnings?: unknown[];
  errors?: unknown[];
}

export interface PreviewView {
  operationID?: string;
  fingerprint?: string;
  status?: string;
}

/** Formats a dry-run preview for review before the apply confirmation. */
export function formatPreviewPlan(plan: PreviewPlanView, preview?: PreviewView): string[] {
  const lines: string[] = [];
  lines.push(`Preview of ${plan.command ?? "operation"}: ${plan.ok === false ? "FAILED" : "no errors"}`);
  if (preview?.fingerprint) lines.push(`Fingerprint: ${preview.fingerprint}`);
  lines.push(`Changed paths: ${(plan.changed ?? []).length}`);
  const warnings = plan.warnings ?? [];
  if (warnings.length > 0) lines.push(`Warnings (${warnings.length}):`);
  for (const warning of warnings.slice(0, 5)) lines.push(`  ! ${String(warning)}`);
  const errors = plan.errors ?? [];
  if (errors.length > 0) lines.push(`Errors (${errors.length}):`);
  for (const error of errors.slice(0, 5)) lines.push(`  x ${String(error)}`);
  lines.push("Applying runs the same command for real; nothing was written yet.");
  return lines;
}

/** Formats a successful apply result. */
export function formatApplyResult(result: {
  ok?: boolean;
  command?: string;
  operationID?: string;
  envelope?: PreviewPlanView;
}): string[] {
  return [
    `Applied ${result.command ?? "operation"} (${result.operationID ?? "unknown"}).`,
    `Changed paths: ${(result.envelope?.changed ?? []).length}`,
  ];
}
