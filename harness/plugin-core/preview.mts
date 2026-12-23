import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import type { Envelope } from './envelope.mjs';
import type { ResolvedEngine } from './engine.mjs';

export interface OperationIdentity {
  root: string;
  engine: { path: string; version: string };
  command: string;
  subcommand?: string;
  args: string[];
  options: Record<string, string | boolean>;
  dryRun: boolean;
}

export type PreviewStatus = 'pending' | 'applying' | 'applied' | 'stale' | 'failed';

export interface PreviewRecord {
  readonly id: string;
  readonly createdAt: string;
  status: PreviewStatus;
  readonly identity: OperationIdentity;
  readonly fingerprint: string;
  readonly plan: Envelope;
}

const stableValue = (value: unknown): unknown => {
  if (value === undefined) return null;
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, item]) => item !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, stableValue(item)]),
    );
  }
  return value;
};

export function stableStringify(value: unknown): string {
  return JSON.stringify(stableValue(value));
}

export function operationIdentity(
  input: {
    root: string;
    command: string;
    subcommand?: string;
    args?: string[];
    options?: Record<string, string | boolean | undefined>;
  },
  engine: ResolvedEngine,
  dryRun: boolean,
): OperationIdentity {
  return {
    root: resolve(input.root),
    engine: { path: engine.path, version: engine.version },
    command: input.command,
    ...(input.subcommand ? { subcommand: input.subcommand } : {}),
    args: [...(input.args ?? [])],
    options: Object.fromEntries(
      Object.entries(input.options ?? {})
        .filter(([, value]) => value !== undefined)
        .sort(([a], [b]) => a.localeCompare(b)),
    ) as Record<string, string | boolean>,
    dryRun,
  };
}

export function fingerprintOperation(identity: OperationIdentity, plan: Envelope): string {
  const canonical = stableStringify({
    identity,
    plan: {
      changed: plan.changed,
      warnings: plan.warnings,
      errors: plan.errors,
      next: plan.next,
      data: plan.data,
    },
  });
  return createHash('sha256').update(canonical).digest('hex');
}

export function fingerprintText(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

const previewStore = new Map<string, PreviewRecord>();
let previewStoreLimit = 64;

export function setPreviewStoreLimit(limit: number): void {
  previewStoreLimit = limit;
}

export function resetPreviewStore(): void {
  previewStore.clear();
}

export function previewStoreLimitValue(): number {
  return previewStoreLimit;
}

export function rememberPreview(record: PreviewRecord): void {
  if (previewStore.size >= previewStoreLimit) {
    const oldest = previewStore.keys().next().value;
    if (oldest) previewStore.delete(oldest);
  }
  previewStore.set(record.id, record);
}

export function getPreview(operationID: string): PreviewRecord | undefined {
  return previewStore.get(operationID);
}

export function createPreviewRecord(
  identity: OperationIdentity,
  plan: Envelope,
  fingerprint = fingerprintOperation(identity, plan),
): PreviewRecord {
  const record: PreviewRecord = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    status: 'pending',
    identity,
    fingerprint,
    plan,
  };
  rememberPreview(record);
  return record;
}

export class StalePreviewError extends Error {
  readonly code = 'SKETCHBOOK_STALE_PREVIEW';
  constructor(message: string) {
    super(message);
  }
}
