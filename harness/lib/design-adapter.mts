import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readJsonSync } from './files.mjs';

export function isEngineSourceRepo(root: string): boolean {
  const pkg = readJsonSync<{ name?: string }>(join(root, 'package.json'));
  if (pkg?.name === '@usesketchbook/cli') return true;
  return existsSync(join(root, 'harness/cli.mjs'))
    && existsSync(join(root, 'harness/manifest.json'))
    && existsSync(join(root, 'harness/commands'));
}

export function projectDesignAdapter(root: string): string {
  const config = readJsonSync<{ designAdapter?: unknown; adapters?: { design?: { tool?: unknown } } }>(join(root, 'harness.config.json'));
  const raw = config?.designAdapter ?? config?.adapters?.design?.tool;
  if (raw == null || raw === '' || raw === 'none' || raw === false) return 'none';
  return String(raw);
}

export function projectUsesFigma(root: string): boolean {
  return projectDesignAdapter(root) === 'figma';
}

export function isAgentWorkflowsPath(path: string): boolean {
  return path === 'AGENT-WORKFLOWS.md' || path.endsWith('/AGENT-WORKFLOWS.md');
}

export function workflowsRouteToFigma(text: string): boolean {
  return /design-figma|figma-fidelity|Sync or verify a Figma design file/.test(text);
}

export function workflowsWithoutFigma(text: string): string {
  return text
    .split('\n')
    .filter((line) => !/design-figma|figma-fidelity|Sync or verify a Figma design file|configured design adapter/.test(line))
    .map((line) => line.replace(/, `sync`/, '').replace(/`sync`, /, ''))
    .join('\n');
}

export function workflowsForProject(root: string, catalogText: string): string {
  if (projectUsesFigma(root) || !workflowsRouteToFigma(catalogText)) return catalogText;
  return workflowsWithoutFigma(catalogText);
}
