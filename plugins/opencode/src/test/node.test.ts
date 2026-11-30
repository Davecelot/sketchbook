import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NODE_ERROR_CODES,
  NodeExecutableError,
  createNodeExecutableResolver,
  resolveNodeExecutable,
} from "../server/node.js";

const probeOk = { status: 0 };
const probeFail = { status: 1 };

test("resolveNodeExecutable probes candidates and prefers execPath when it behaves like Node", () => {
  const probes: string[] = [];
  const resolver = createNodeExecutableResolver({
    execPath: "/some/node",
    probe: (candidate) => {
      probes.push(candidate);
      return probeOk;
    },
  });
  assert.equal(resolver.resolve(), "/some/node");
  assert.deepEqual(probes, ["/some/node"]);
});

test("the resolver falls back to the PATH node when execPath is not Node", () => {
  const probes: string[] = [];
  const resolver = createNodeExecutableResolver({
    execPath: "/Applications/OpenCode.app/opencode",
    probe: (candidate) => {
      probes.push(candidate);
      return candidate === "node" ? probeOk : probeFail;
    },
  });
  assert.equal(resolver.resolve(), "node");
  assert.deepEqual(probes, ["/Applications/OpenCode.app/opencode", "node"]);
});

test("the resolution is cached: the probe runs once", () => {
  let calls = 0;
  const resolver = createNodeExecutableResolver({
    execPath: "/some/node",
    probe: () => {
      calls += 1;
      return probeOk;
    },
  });
  assert.equal(resolver.resolve(), "/some/node");
  assert.equal(resolver.resolve(), "/some/node");
  assert.equal(calls, 1);
  resolver.reset();
  assert.equal(resolver.resolve(), "/some/node");
  assert.equal(calls, 2);
});

test("windows candidates include node.exe", () => {
  const probes: string[] = [];
  const resolver = createNodeExecutableResolver({
    execPath: "/host/opencode.exe",
    platform: "win32",
    probe: (candidate) => {
      probes.push(candidate);
      return candidate === "node.exe" ? probeOk : probeFail;
    },
  });
  assert.equal(resolver.resolve(), "node.exe");
  assert.deepEqual(probes, ["/host/opencode.exe", "node.exe"]);
});

test("a spawn error disqualifies a candidate", () => {
  const resolver = createNodeExecutableResolver({
    execPath: "/host/opencode",
    probe: (candidate) =>
      candidate === "node"
        ? { status: 0 }
        : { status: null, error: new Error("spawn failed") },
  });
  assert.equal(resolver.resolve(), "node");
});

test("no usable candidate raises a typed error naming every attempt", () => {
  const resolver = createNodeExecutableResolver({
    execPath: "/host/opencode",
    probe: () => probeFail,
  });
  assert.throws(
    () => resolver.resolve(),
    (error: NodeExecutableError) => {
      assert.equal(error.code, NODE_ERROR_CODES.notFound);
      assert.match(error.message, /No Node\.js executable found/);
      assert.match(error.message, /\/host\/opencode/);
      return true;
    },
  );
});

test("the process-wide resolver returns a working executable in a Node host", () => {
  const resolved = resolveNodeExecutable();
  assert.ok(typeof resolved === "string" && resolved.length > 0);
});
