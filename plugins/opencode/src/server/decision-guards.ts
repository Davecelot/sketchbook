// Provider-neutral settled-decision policy. Accepted decisions stay settled;
// new entries may be added, and proposed entries may still change.
export interface DecisionCheck {
  allowed: boolean;
  reason?: string;
}

const SETTLED = /### SB-\d{4} /;
const NEW_ENTRY = /^### SB-\d{4} /;

export function settledDecisions(content: string): string[] {
  return content
    .split(/\n(?=### SB-\d{4} )/)
    .slice(1)
    .map((entry) => entry.trim())
    .filter((entry) => SETTLED.test(entry) && !/\*\*Status:\*\* proposed/.test(entry));
}

export function inspectDecisionWrite(current: string, next: string): DecisionCheck {
  const missing = settledDecisions(current).find((entry) => !next.includes(entry));
  if (!missing) return { allowed: true };
  return {
    allowed: false,
    reason: `this write would change or remove ${missing.slice(4, 11)}.`,
  };
}

export interface DecisionEdit {
  oldString?: string;
  newString?: string;
}

export function inspectDecisionEdits(
  current: string,
  edits: DecisionEdit[],
): DecisionCheck {
  const entries = settledDecisions(current);
  for (const { oldString: oldText = "", newString: newText = "" } of edits) {
    if (!oldText) continue;
    const touched = entries.find(
      (entry) => entry.includes(oldText) || oldText.includes(entry.slice(0, 40)),
    );
    if (!touched) continue;
    if (!newText.includes(oldText)) {
      return { allowed: false, reason: `this edit changes ${touched.slice(4, 11)}.` };
    }
    const added = newText.replace(oldText, "").replace(/^[\s-]+/, "");
    if (added && !NEW_ENTRY.test(added)) {
      return { allowed: false, reason: `this edit adds text to ${touched.slice(4, 11)}.` };
    }
  }
  return { allowed: true };
}
