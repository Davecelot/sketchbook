---
name: security-guardian
description: >
  Advisory repository-security checks (secrets, npm audit, lockfile
  integrity, sensitive files) with a GO / REVIEW NEEDED report; never
  blocks. Trigger: before committing or pushing, adding or upgrading a
  dependency, a PR touching package files, `.env*`, CI, git hooks or
  agent settings, or "is this safe to commit / merge / publish?".
metadata:
  author: sketchbook
  version: "1.0.0"
  changelog: Rendered from the shared workflow
  auto-invoke: See description
  allowed-tools: Governed by the client and user
---

# Security Guardian

## When to use

Use this skill when:

- Doing an advisory security dry-run before `git commit` or `git push`.
- Adding, upgrading, or reviewing a dependency in `package.json` or
  `package-lock.json`.
- Reviewing a PR that touches dependency manifests, `.env*` files, CI
   config, git hooks, or agent skill, hook, or permission changes.
- Someone asks "is this safe to commit / merge / publish?"

Do NOT use this skill for:

- Fixing the flagged issue yourself without saying so: report first, then
  ask before removing secrets from history, rotating keys, or bumping deps.
- Blocking a commit or push autonomously. `.githooks/pre-commit` and
  `pre-push` run `sketchbook check`, not this skill; it is report-only.
- Code-level review of XSS, injection or unsafe HTML rendering in
  components: that is the Security lens of `review-rangers`.
- Full SCA/SBOM generation, license-compliance auditing, or penetration
  testing: flag the need, don't attempt to build that here.

## Critical patterns

1. **Advisory-only contract.** This skill **never** blocks a commit or
   push and never exits non-zero in a way meant to halt anything. It
   always finishes with a report so a human decides. A real blocking gate
   (a git hook or CI job) is a separate, explicit decision.
2. **Four gates, in order, never abort early.** Collect every result
   before reporting: secret scan → dependency audit → lockfile integrity →
   sensitive-file review.
3. **Run the scanner script, not hand-built commands.** Run
   `scripts/security-scan.sh` beside the skill (or the native projection
   of it): it runs all four gates end-to-end, stays advisory, and always
   exits 0. Prefer a dedicated secret scanner (gitleaks, trufflehog) when
   installed; the script's grep fallback runs regardless, over the diff —
   not the whole tree.
   The secret scan also flags a design file key added to `harness.config.json` or `generated/design/*.json`, as path:line only.
4. **Never print a secret value.** Quote only the file path, line number,
   and the variable name or pattern that matched (e.g. "AWS-style access
   key pattern"). This applies to the report and to any transcript.
5. **Scope detection.** Pre-commit: staged files. Pre-push / PR review:
   changed files vs. the default branch. Classify each changed path into
   a gate bucket: package manifests → `js-deps`; `.env*`, keys, agent/tool
   credential config → `secrets-sensitive`; CI, git hooks, agent
   instructions and configuration → `ci-config`; everything else →
   secret-scan only. If `js-deps` is empty, report the dependency audit as
   skipped rather than running it needlessly.

## Decision tree

```text
Scope?  --> pre-commit: staged files | pre-push/PR: diff vs. default branch
Secret scan (always runs) --> dedicated tool if installed, grep fallback regardless
js-deps changed? --> dependency audit
Lockfile out of sync? --> flag drift
secrets-sensitive or ci-config touched? --> manual-review checklist
Report: GO / REVIEW NEEDED (never "blocked")
```

## Report structure

1. **Header**: scope (staged/branch), mode (pre-commit/pre-push/PR review/dry-run).
2. **Gate summary table**: one row per gate, PASS / FLAGGED / SKIPPED, notes.
3. **Verdict**: one line, `GO` or `REVIEW NEEDED` (never "blocked": this is advisory).
4. **Findings**: one block per flagged item — title, location (`path:line` or `package.json (dependency: <name>@<version>)`), risk in plain language, exact suggested fix, severity (low | medium | high | critical).
5. **Recommended next steps**: ordered, concrete, most urgent first.

GO / REVIEW NEEDED criteria: any secret match is REVIEW NEEDED;
critical/high dependency advisories are REVIEW NEEDED; moderate/low
advisories are listed without blocking; lockfile drift is REVIEW NEEDED
(installs are not reproducible); sensitive/CI-config files surface a
manual-review checklist without failing the gate.

## Commands

```bash
bash .agents/skills/security-guardian/scripts/security-scan.sh            # all gates, staged scope, advisory, exits 0
bash .agents/skills/security-guardian/scripts/security-scan.sh --branch   # branch vs. the default branch
```

Or run the script beside this skill when `.agents/skills/security-guardian/` is absent, for example in the Sketchbook source repo or a `.claude`-only layout.

## Resources

- [`assets/SECURE-CONTRIBUTING-CHECKLIST.md`](assets/SECURE-CONTRIBUTING-CHECKLIST.md): the short contributor and reviewer checklist this skill enforces (dependencies, secrets, rendering, reviews). Point people at it; a checklist nobody reads protects no one.
- [`scripts/security-scan.sh`](scripts/security-scan.sh): the gate implementation (secret scan, `npm audit`, lockfile integrity, sensitive-file review). For a native projection, run the script beside the skill from the project root instead.
- `review-rangers`: code-level security review (XSS, unsafe HTML, credential exposure in components).
