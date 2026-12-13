---
paths:
  - "package.json"
  - "package-lock.json"
  - ".github/**"
  - ".githooks/**"
  - "docs/releasing.md"
---

# Rule: local verification (maintainer-only)

Sketchbook runs on a $0 budget: no GitHub Actions, no hosted runners, no scheduled or automated CI jobs of any kind. `.github/workflows/` stays empty (check H4, SB-0120). Never create, enable or propose hosted automation; do not suggest `gh run`, workflow triggers or any paid/limited-quota hosted job.

For maintainers of the Sketchbook source checkout, in any supported AI client:

- Run every verification locally with the repository's own scripts; before a merge or release, the full `npm run verify` on a clean tree (SB-0120). The `.githooks` gates also run locally on every push.
- Say which commands you actually ran; never claim a hosted check covered anything.
- Scope: this rule applies to the Sketchbook source repository only. Downstream projects created by `sketchbook init` may choose their own CI; this rule must not be pushed on them.
