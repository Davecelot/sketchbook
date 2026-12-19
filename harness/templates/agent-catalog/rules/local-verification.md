---
paths:
  - "package.json"
  - "package-lock.json"
  - ".github/**"
  - ".githooks/**"
  - "docs/releasing.md"
---

# Rule: local verification (maintainer-only)

Sketchbook keeps verification on a $0 budget. Checks, tests, typecheck, lint, Storybook and component specs run locally (SB-0120). The only hosted job allowed in this source repository is the dependency-audit workflow `.github/workflows/security.yml` (check H4, SB-0173). Do not add other GitHub workflows, scheduled verify jobs, or paid hosted runners.

For maintainers of the Sketchbook source checkout, in any supported AI client:

- Run every verification locally with the repository's own scripts; before a merge or release, the full `npm run verify` on a clean tree (SB-0120). The `.githooks` gates also run locally on every push.
- Say which commands you actually ran; never claim a hosted check covered anything except the dependency audit in `security.yml`.
- Scope: this rule applies to the Sketchbook source repository only. Downstream projects created by `sketchbook init` may choose their own CI; this rule must not be pushed on them.
