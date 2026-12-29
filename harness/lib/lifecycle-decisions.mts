// Lifecycle decisions (SB-0127): the accepted SB entries that govern a component's status. The optional
// structured fields (Component, Target-status, Approved-by, Contract-digest) extend the X1 record; an entry
// without them is an ordinary decision and is ignored here. Contracts and accepted decisions define intended
// behavior; this module is the reader R1 (and later the promote CLI) verify against.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDecisions, type DecisionEntry } from '../checks/x1-decisions.mjs';
import { sha, sorted } from './plan-approval.mjs';

export const DECISIONS_FILE = 'spec/decisions/DECISIONS.md';
export type LifecycleEntry = DecisionEntry;

const norm = (s: string): string => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const isLifecycleEntry = (e: DecisionEntry): boolean => Boolean(e.component || e.target);

export function decisionLog(root: string): DecisionEntry[] {
  const file = join(root, DECISIONS_FILE);
  return existsSync(file) ? parseDecisions(readFileSync(file, 'utf8')) : [];
}

// Every lifecycle entry naming the component, log order (newest first).
export function lifecycleOf(entries: DecisionEntry[], component: string): LifecycleEntry[] {
  return entries.filter((e) => isLifecycleEntry(e) && norm(e.component ?? '') === norm(component));
}

// Superseded records: status superseded, or named by another record's Supersedes / Superseded by.
function supersededIds(entries: DecisionEntry[]): Set<string> {
  const out = new Set<string>();
  for (const e of entries) {
    if (e.status === 'superseded' && e.id) out.add(e.id);
    if (e.supersededBy && e.id) out.add(e.id);
    if (e.supersedes) out.add(e.supersedes);
  }
  return out;
}

// The records that currently govern the component: not superseded. There should be exactly one.
export function currentLifecycle(entries: DecisionEntry[], component: string): LifecycleEntry[] {
  const gone = supersededIds(entries);
  return lifecycleOf(entries, component).filter((e) => e.id && !gone.has(e.id));
}

// The supersession chain for a component, newest first (for the history view and the migrate command).
export function lifecycleHistory(entries: DecisionEntry[], component: string): LifecycleEntry[] {
  return lifecycleOf(entries, component);
}

// The lifecycle digest: semantic contract content (everything except $schema, status, version,
// realization metadata and the citation list) plus the digest of each cited normative decision. Changing
// realization metadata or implementation code never invalidates it; changing the contract or a cited
// decision does. The record's own body is excluded (its Contract-digest is part of that body).
const UNSCOPED = new Set(['$schema', 'status', 'version', 'realizations', 'decisions', 'examples']);

export function semanticContract(contract: object): Record<string, unknown> {
  return sorted(Object.fromEntries(Object.entries(contract).filter(([k]) => !UNSCOPED.has(k)))) as Record<string, unknown>;
}

export function decisionDigest(e: DecisionEntry): string {
  return sha(e.body);
}

export function lifecycleDigest(contract: object, entries: DecisionEntry[], selfId?: string): string {
  const cited = ((contract as { decisions?: string[] }).decisions ?? []).filter((d) => /^(SB-\d{4}|D-\d{3})$/.test(d));
  const bodies: Record<string, string> = {};
  for (const id of cited) {
    if (id === selfId) continue;
    const e = entries.find((x) => x.id === id);
    bodies[id] = e ? decisionDigest(e) : 'absent';
  }
  return sha(JSON.stringify({ contract: semanticContract(contract), decisions: bodies }));
}

export interface LifecycleProblem { msg: string; fix: string }
export interface LifecycleVerdict { ok: boolean; decision?: LifecycleEntry; errors: LifecycleProblem[] }

export interface LifecycleClaim { component: string; status: string; contract: { decisions?: string[] } & object; needApproval?: boolean; catalogContract?: object }

// Whether an accepted lifecycle decision may authorize the claimed status. Every failure is actionable:
// it names the missing piece (decision, approval, citation or digest).
export function verifyLifecycle(entries: DecisionEntry[], claim: LifecycleClaim): LifecycleVerdict {
  const { component, status, contract } = claim;
  const none: LifecycleProblem = {
    msg: `no lifecycle decision for ${component}`,
    fix: 'Record an accepted decision in spec/decisions/DECISIONS.md with Component, Target-status and Contract-digest, cite it in the contract, and have a person approve it (Approved-by).',
  };
  const candidates = lifecycleOf(entries, component);
  if (!candidates.length) return { ok: false, errors: [none] };
  const current = currentLifecycle(entries, component);
  if (!current.length) {
    return { ok: false, errors: [{ msg: `every lifecycle decision for ${component} is superseded`, fix: 'Record a new decision that supersedes the old one, and cite it in the contract.' }] };
  }
  if (current.length > 1) {
    return { ok: false, errors: [{ msg: `${current.length} current lifecycle decisions govern ${component} (${current.map((e) => e.id).join(', ')})`, fix: 'Supersede all but one; a component is governed by exactly one current decision.' }] };
  }
  const d = current[0] as LifecycleEntry;
  const err = (msg: string, fix: string): LifecycleVerdict => ({ ok: false, decision: d, errors: [{ msg, fix }] });
  if (d.status !== 'accepted') {
    return err(`decision ${d.id} is ${d.status}, not accepted`, 'A person reviews the record and changes its status to accepted.');
  }
  if ((d.target ?? '') !== status) {
    return err(`decision ${d.id} targets "${d.target ?? 'no status'}", not "${status}"`, `Supersede it with an accepted decision whose Target-status is ${status}.`);
  }
  if (claim.needApproval && !d.approvedBy) {
    return err(`decision ${d.id} names no person (Approved-by)`, 'A person adds "Approved-by: <name>" to the decision.');
  }
  if (!(contract.decisions ?? []).includes(d.id ?? '')) {
    return err(`decision ${d.id} is not cited in the contract (contract.decisions)`, `Add "${d.id}" to the contract's decisions.`);
  }
  if (d.digest !== lifecycleDigest(contract, entries, d.id)
    && !(claim.catalogContract && d.digest === lifecycleDigest(claim.catalogContract, entries, d.id))) {
    return err(`decision ${d.id} has a stale Contract-digest: the contract or one of its cited decisions changed after acceptance`, 'Record a new accepted decision for the current contract and cite it (the old one stays as history).');
  }
  return { ok: true, decision: d, errors: [] };
}
