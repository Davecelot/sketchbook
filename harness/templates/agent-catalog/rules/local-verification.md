---
paths:
  - "package.json"
  - "package-lock.json"
  - ".github/**"
  - ".githooks/**"
  - "docs/releasing.md"
---

# Rule: local verification (maintainer-only)

Sketchbook runs on a $0 budget: no GitHub Actions, no hosted runners, no scheduled or automated CI jobs of any kind. Actions is off for this repository and `.github/workflows/` stays empty (SB-0120).

For maintainers of the Sketchbook source checkout, in any supported AI client (Claude, Codex, Gemini, Copilot, OpenCode, Cursor, Windsurf, Antigravity, Kiro):

- Never create, enable, re-enable or propose GitHub workflows, runner files or hosted automation. Do not suggest `gh run`, workflow triggers or any paid/limited-quota hosted job.
- Run every verification locally: `npm run check`, `npm run test:harness`, `npm run typecheck`, `npm run lint`, and — before a merge or release — the full `npm run verify` on a clean tree (SB-0120). The `.githooks/pre-push` fast gates also run locally on every push.
- Say which commands you actually ran; never claim a hosted check covered anything.
- Scope: this rule applies to the Sketchbook source repository only. Downstream projects created by `sketchbook init` may choose their own CI; this rule must not be pushed on them.
