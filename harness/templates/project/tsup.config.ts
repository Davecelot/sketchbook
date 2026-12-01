import { defineConfig } from 'tsup';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const componentEntries = (): Record<string, string> => {
  const root = new URL('./src/components', import.meta.url).pathname;
  const entries: Record<string, string> = {};
  for (const name of readdirSync(root).filter((p) => statSync(join(root, p)).isDirectory()).sort()) {
    entries[`components/${name}/index`] = join(root, name, 'index.ts');
  }
  return entries;
};

export default defineConfig([
  {
    // Library build: ESM + types; lit stays a dependency. Per-component entries let a bundler
    // import only what a page uses while the barrel keeps every element registered.
    entry: { index: 'src/index.ts', ...componentEntries() },
    format: ['esm'],
    dts: true,
    clean: true,
  },
  {
    // Browser bundle for no-bundler consumers: registers every element on load, lit inlined.
    // Load generated/css/tokens.css (published as ./tokens.css) in the host document.
    entry: { 'sketchbook': 'src/index.ts' },
    format: ['iife'],
    globalName: 'Sketchbook',
    noExternal: ['lit'],
    minify: true,
    dts: false,
    outExtension: () => ({ js: '.js' }),
  },
]);
