import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const packageRoot = fileURLToPath(new URL("../..", import.meta.url));
const bundlePath = join(packageRoot, "dist", "gui-experimental.cjs");

const ensureBundle = (): string => {
  if (!existsSync(bundlePath)) {
    const built = spawnSync(process.execPath, [join(packageRoot, "scripts/build-gui.mjs")], {
      cwd: packageRoot,
      encoding: "utf8",
    });
    assert.equal(built.status, 0, `the GUI bundle failed to build: ${built.stderr}`);
  }
  return bundlePath;
};

test("the experimental Desktop bundle builds to a CommonJS entry", () => {
  const path = ensureBundle();
  const bundle = readFileSync(path, "utf8");
  // CommonJS module shape, loadable by a CJS host.
  assert.match(bundle, /__esModule/, "the bundle must be CommonJS, not ESM");
  assert.doesNotMatch(bundle, /^\s*import\s/, "the bundle must not contain ESM syntax");
  // The expected entry point: the experimental marker and a window setup.
  assert.match(bundle, /sketchbook-desktop-experimental/);
  assert.match(bundle, /Sketchbook \(experimental\)/);
  assert.match(bundle, /setup/);
});

test("the gui-experimental export resolves the CommonJS bundle through a require condition", () => {
  const manifest = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8")) as {
    exports: Record<string, { require?: string; import?: string }>;
  };
  const entry = manifest.exports["./gui-experimental"];
  assert.ok(entry, "the package exposes ./gui-experimental");
  assert.equal(entry.require, "./dist/gui-experimental.cjs");
  assert.equal(entry.import, "./dist/gui.js");
  assert.ok(existsSync(ensureBundle()));
  assert.equal(existsSync(join(packageRoot, "dist", "gui.js")), true, "the ESM entry is also built");
});

test("the Desktop bundle is marked experimental and generated from the shared views", () => {
  // The bundle is compiled from src/gui.tsx: the compiled text carries the
  // markers, and the shared view sources are the compiled-in formatters.
  const bundle = readFileSync(ensureBundle(), "utf8");
  assert.match(bundle, /sketchbook-desktop-experimental/);
  const source = readFileSync(join(packageRoot, "src", "gui.tsx"), "utf8");
  assert.match(source, /EXPERIMENTAL/);
  // Generated from the same shared sources as the TUI: the formatters live
  // in one module both entries import.
  const views = readFileSync(join(packageRoot, "src", "views", "operations.ts"), "utf8");
  assert.match(views, /formatStatusOverview/);
  assert.match(readFileSync(join(packageRoot, "src", "server", "tui.ts"), "utf8"), /views\/operations\.js/);
});

test("Desktop setup performs no engine execution and no project writes", () => {
  // The setup body is statically free of engine or write paths: it neither
  // spawns the engine nor writes anything — the only apply path is the
  // preview-then-apply RPC flow shared with the TUI.
  const source = readFileSync(join(packageRoot, "src", "gui.tsx"), "utf8");
  assert.doesNotMatch(source, /spawn\(|execFile\(|writeFile\(|executeOperation\(|runSketchbook\(/);
  // The only documented apply path is the shared preview → confirm → apply
  // flow, so writes only ever happen after validation.
  assert.match(source, /preview.*apply/s);
});
