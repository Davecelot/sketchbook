import { test } from "node:test";
import assert from "node:assert/strict";
import {
  inspectDecisionEdits,
  inspectDecisionWrite,
  settledDecisions,
} from "../server/decision-guards.js";

const accepted = `### SB-0001 · 2026-01-01 · Use a native button
**Status:** accepted
**Decision:** Use a native button.
`;

const proposed = `### SB-0002 · 2026-01-02 · Try a div
**Status:** proposed
**Decision:** Use a div.
`;

const log = `# Decisions\n\n${accepted}\n${proposed}`;

test("only accepted decisions are settled", () => {
  assert.equal(settledDecisions(log).length, 1);
  assert.match(settledDecisions(log)[0] ?? "", /SB-0001/);
});

test("a write may add or edit proposed entries but not drop accepted ones", () => {
  assert.equal(inspectDecisionWrite(log, log + "\n### SB-0003 · New\n").allowed, true);
  assert.equal(inspectDecisionWrite(log, log.replace(accepted, "")).allowed, false);
});

test("an edit may add a whole new entry but not reword a settled one", () => {
  const ok = inspectDecisionEdits(log, [
    { oldString: "**Decision:** Use a native button.", newString: "**Decision:** Use a native button.\n### SB-0003 · New\n" },
  ]);
  assert.equal(ok.allowed, true);

  const changed = inspectDecisionEdits(log, [
    { oldString: "**Decision:** Use a native button.", newString: "**Decision:** Use a div." },
  ]);
  assert.equal(changed.allowed, false);
});
