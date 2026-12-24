import { startStudio } from '../dist/index.js';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

export async function withStudio(run, options = {}) {
  const handle = await startStudio({ root: options.root ?? REPO, port: 0, open: false, host: '127.0.0.1' });
  try {
    return await run(handle);
  } finally {
    await handle.close();
  }
}

export function headers(handle, extra = {}) {
  return { Host: `127.0.0.1:${handle.port}`, ...extra };
}

export async function mutate(handle, path, body, extra = {}) {
  return fetch(`${handle.url}${path}`, {
    method: 'POST',
    headers: {
      ...headers(handle),
      Origin: handle.url,
      'Sec-Fetch-Site': 'same-origin',
      'X-Studio-CSRF': handle.csrf,
      'Content-Type': 'application/json',
      ...extra,
    },
    body: JSON.stringify(body ?? {}),
  });
}
