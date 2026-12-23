import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
const stableValue = (value) => {
    if (value === undefined)
        return null;
    if (Array.isArray(value))
        return value.map(stableValue);
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value)
            .filter(([, item]) => item !== undefined)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([key, item]) => [key, stableValue(item)]));
    }
    return value;
};
export function stableStringify(value) {
    return JSON.stringify(stableValue(value));
}
export function operationIdentity(input, engine, dryRun) {
    return {
        root: resolve(input.root),
        engine: { path: engine.path, version: engine.version },
        command: input.command,
        ...(input.subcommand ? { subcommand: input.subcommand } : {}),
        args: [...(input.args ?? [])],
        options: Object.fromEntries(Object.entries(input.options ?? {})
            .filter(([, value]) => value !== undefined)
            .sort(([a], [b]) => a.localeCompare(b))),
        dryRun,
    };
}
export function fingerprintOperation(identity, plan) {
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
export function fingerprintText(value) {
    return createHash('sha256').update(value).digest('hex');
}
const previewStore = new Map();
let previewStoreLimit = 64;
export function setPreviewStoreLimit(limit) {
    previewStoreLimit = limit;
}
export function resetPreviewStore() {
    previewStore.clear();
}
export function previewStoreLimitValue() {
    return previewStoreLimit;
}
export function rememberPreview(record) {
    if (previewStore.size >= previewStoreLimit) {
        const oldest = previewStore.keys().next().value;
        if (oldest)
            previewStore.delete(oldest);
    }
    previewStore.set(record.id, record);
}
export function getPreview(operationID) {
    return previewStore.get(operationID);
}
export function createPreviewRecord(identity, plan, fingerprint = fingerprintOperation(identity, plan)) {
    const record = {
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
    code = 'SKETCHBOOK_STALE_PREVIEW';
    constructor(message) {
        super(message);
    }
}
