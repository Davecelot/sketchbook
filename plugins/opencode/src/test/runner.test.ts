import { test } from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { runSketchbook } from "../server/runner.js";
import { makeEngineProject, type StubOptions } from "./fixtures.js";

const withProject = async (
  run: (dir: string) => Promise<void>,
  prefix = "sketchbook-plugin-runner-",
  options: StubOptions = {},
): Promise<void> => {
  const dir = await makeEngineProject(prefix, options);
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};

test("runSketchbook invokes capabilities and returns an envelope", () =>
  withProject(async (dir) => {
    const result = await runSketchbook({ root: dir, command: "capabilities" });
    assert.equal(result.envelope.ok, true);
    assert.equal(result.envelope.command, "capabilities");
    assert.ok(Array.isArray(result.envelope.changed));
    assert.equal(result.engine.source, "project");
  }));

test("runSketchbook forwards cancellation through AbortSignal", () =>
  withProject(async (dir) => {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      runSketchbook({ root: dir, command: "capabilities", signal: controller.signal }),
      /killed|abort/,
    );
  }));

test("runSketchbook reports progress lines", () =>
  withProject(async (dir) => {
    const lines: Array<{ line: string; source: string }> = [];
    await runSketchbook({
      root: dir,
      command: "capabilities",
      onLine: (line, source) => lines.push({ line, source }),
    });
    assert.ok(lines.some((l) => l.source === "stdout"));
  }));

test("runSketchbook treats exit code 2 as success with flags", () =>
  withProject(
    async (dir) => {
      const result = await runSketchbook({ root: dir, command: "capabilities" });
      assert.equal(result.envelope.ok, true);
      assert.equal(result.envelope.command, "capabilities");
      assert.equal(result.engine.source, "project");
    },
    "sketchbook-plugin-runner-flags-",
    { exitCode: 2 },
  ));

test("runSketchbook enforces a timeout", () =>
  withProject(
    async (dir) => {
      await assert.rejects(
        runSketchbook({ root: dir, command: "capabilities", timeoutMs: 10 }),
        /timed out/,
      );
    },
    "sketchbook-plugin-runner-timeout-",
    { delayMs: 200 },
  ));

test("runSketchbook enforces an output limit", () =>
  withProject(
    async (dir) => {
      await assert.rejects(
        runSketchbook({ root: dir, command: "capabilities", maxOutputBytes: 100 }),
        /output exceeded/,
      );
    },
    "sketchbook-plugin-runner-output-",
    { outputBytes: 1024 },
  ));

test("runSketchbook escalates to SIGKILL when the engine ignores SIGTERM", () =>
  withProject(
    async (dir) => {
      const controller = new AbortController();
      const started = runSketchbook({
        root: dir,
        command: "capabilities",
        signal: controller.signal,
      });
      // Give the child time to install its SIGTERM handler and start.
      await new Promise((resolve) => setTimeout(resolve, 100));
      controller.abort();
      const startedAt = Date.now();
      await assert.rejects(
        started,
        (error: { code?: string }) => {
          assert.equal(error.code, "SKETCHBOOK_CANCELLED");
          return true;
        },
      );
      // SIGTERM alone would never stop this engine: the rejection proves the
      // SIGKILL escalation fired within the grace window (plus scheduling).
      const elapsed = Date.now() - startedAt;
      assert.ok(elapsed >= 1900, `escalation waited for the grace period (${elapsed}ms)`);
      assert.ok(elapsed < 10_000, `escalation did not hang (${elapsed}ms)`);
    },
    "sketchbook-plugin-runner-sigterm-",
    { ignoreSigterm: true, delayMs: 5_000 },
  ));
