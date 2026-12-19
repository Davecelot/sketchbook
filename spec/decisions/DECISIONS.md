# Decisions

Design-system decisions for this installation, newest first (harness format). Accepted decisions are read-only; change one by adding a new entry that supersedes it. The harness's own decision log (D-001 to D-039) lives in the "Sketchbook — Harness spec" doc, Decisions tab.

## Index
- Foundations: SB-0111, SB-0110, SB-0109, SB-0107, SB-0106, SB-0064, SB-0063, SB-0058, SB-0050, SB-0044, SB-0043, SB-0042, SB-0041, SB-0040, SB-0029, SB-0027, SB-0026, SB-0025, SB-0024
- Incidents (error log): SB-0167, SB-0072, SB-0067, SB-0059, SB-0049, SB-0019, SB-0018, SB-0016, SB-0015, SB-0014, SB-0013
- Docs: SB-0112, SB-0096, SB-0095, SB-0094, SB-0093, SB-0092, SB-0091, SB-0090, SB-0089, SB-0074, SB-0034, SB-0033
- Process: SB-0173, SB-0172, SB-0171, SB-0170, SB-0169, SB-0168, SB-0128, SB-0127, SB-0126, SB-0125, SB-0124, SB-0123, SB-0122, SB-0120, SB-0119, SB-0117, SB-0116, SB-0114, SB-0113, SB-0099, SB-0098, SB-0097, SB-0088, SB-0086, SB-0085, SB-0084, SB-0083, SB-0082, SB-0081, SB-0080, SB-0079, SB-0078, SB-0077, SB-0076, SB-0075, SB-0073, SB-0071, SB-0070, SB-0068, SB-0066, SB-0065, SB-0062, SB-0061, SB-0057, SB-0053, SB-0052, SB-0051, SB-0048, SB-0046, SB-0039, SB-0038, SB-0037, SB-0028, SB-0023, SB-0022, SB-0020, SB-0017, SB-0011, SB-0010, SB-0008, SB-0003, SB-0002
- Theme: SB-0110, SB-0109, SB-0107, SB-0106, SB-0105, SB-0104, SB-0100, SB-0055, SB-0054, SB-0047, SB-0036, SB-0021, SB-0004
- Components: SB-0166, SB-0165, SB-0164, SB-0163, SB-0162, SB-0161, SB-0160, SB-0159, SB-0158, SB-0157, SB-0156, SB-0155, SB-0154, SB-0153, SB-0152, SB-0151, SB-0150, SB-0149, SB-0148, SB-0147, SB-0146, SB-0145, SB-0144, SB-0143, SB-0142, SB-0141, SB-0140, SB-0139, SB-0138, SB-0137, SB-0136, SB-0135, SB-0134, SB-0133, SB-0132, SB-0131, SB-0130, SB-0129, SB-0121, SB-0118, SB-0115, SB-0108, SB-0103, SB-0102, SB-0101, SB-0087, SB-0060, SB-0045, SB-0012, SB-0009, SB-0007, SB-0006, SB-0005
- Patterns: SB-0069, SB-0032, SB-0031, SB-0030

---

### SB-0173 · 2026-12-19 · A SHA-pinned dependency-audit workflow may run on GitHub
**Status:** proposed
**Context:** SB-0120 turned hosted CI off after the full verify workflow used most of the free Actions minutes. The repository still needs a cheap, reviewable dependency audit on pushes and pull requests to `main`, plus weekly Dependabot updates. That job is `npm ci` and `npm run audit`, not the Storybook or Playwright gates.
**Decision:** Keep the local gates from SB-0120 for checks, tests, typecheck, lint, Storybook and component specs. Allow one hosted workflow, `.github/workflows/security.yml`, that runs the existing `npm run audit` script on push and pull request to `main`. Pin every `uses:` action to a full commit SHA. Cover npm and GitHub Actions with weekly Dependabot updates. Check H4 allows only that workflow file in the source repository. Other hosted CI still needs a later decision.
**Why:** A dependency audit is short, matches the existing `audit` script and the security-guardian gate, and does not restore the expensive verify matrix. SHA pins keep a tag move from changing the job.
**Watch out:** GitHub Actions must be enabled for the workflow to run; SB-0120 left it off. `ignore-scripts=true` skips install scripts and `npm run` pre/post hooks, so the main scripts rebuild the harness themselves and `npm pack` needs a prior `npm run build`. The owner accepts this record before merge.

### SB-0172 · 2026-12-15 · Rendered measurement lives in the engine as `sketchbook measure`
**Status:** accepted
**Context:** Design reviews from source alone missed one-pixel slips and colors doing two jobs (December 2026 skill evals, `docs/research/skill-evals/`), and reviews from screenshots could only estimate contrast. The `design-refiner` skill needed values a browser actually renders, and the reference-to-system path needed a way to read a live page into the same proposal `audit-css` builds from stylesheets.
**Decision:** Add `sketchbook measure <url|file>`. It renders the target in Chromium through `@playwright/test` (loaded only when the command runs), at 390 and 1440 px in light and dark by default, and reports type styles, text colors and their interactive roles, contrast against the composited background, spacing slips against a 4 px rhythm, near-miss edges, fonts that fail to render, motion over 300 ms or with overshoot, and missing reduced-motion and `:focus-visible` rules. Each value is labeled measured or estimated with the reason. It writes nothing unless asked: `--shots <dir>` saves screenshots, `--propose` writes `generated/import/reference.proposal.json` through the `audit-css` proposal builder. It judges no hierarchy, content or taste.
**Why:** One engine owns the measurement, so skills, the CLI and the OpenCode plugin (via `capabilities`) get the same numbers, and the color math stays in `harness/lib/color.mts`. Keeping Playwright a lazy import adds no runtime dependency; projects already install Chromium at setup.
**Watch out:** Contrast over images, gradients or partly transparent elements is never reported as a measured ratio. Cross-origin stylesheets cannot be read, which turns the reduced-motion and focus-visible findings into estimates. The tool is evidence for a reviewer, not a gate: do not wire it into `check` or CI as a pass/fail.

### SB-0171 · 2026-12-13 · Lifecycle evidence digests only the project's current files
**Status:** proposed
**Supersedes:** SB-0167
**Context:** SB-0167 fixed `canonical()` to read the project's current file first, but kept the frozen catalog blob as a fallback for an absent file and had R1 compare green against both a plain (`project`) and a canonical digest. Every path a unit manifest lists is a file `init` and `add` install, so the fallback only ever ran for a file the project had deleted: a deleted implementation file kept R1's freshness gate green.
**Decision:** `canonical()` reads only the project's current file (renames un-applied, prefix rewritten to `sb`); an absent file digests as `absent`, so deleting a file makes a recorded green stale. The blob fallback and the `project` digest are removed: R1 accepts a green that matches the live run inputs, or the canonical inputs that survive a token rename or a prefix change (harness/lib/evidence-catalog.mts, harness/checks/r1-registry.mts). Shipped blobs are still read, with their hash verified, to tell an untouched install's evidence from a local edit (harness/lib/shipped-unit.mts). This supersedes SB-0167's fallback only; its incident account and Watch out stand.
**Why:** A freshness gate must digest what the project holds now; a file that is gone cannot pass for one that shipped.
**Watch out:** A project that removes a shipped file on purpose re-records green; that is the intended cost.

### SB-0170 · 2026-12-13 · A rule claims only the checks that enforce it
**Status:** proposed
**Context:** H5 banned caveats such as "no automated check yet" outright, without checking anything, so rules replaced honest caveats with enforcement claims no check backed: contract-first credited C1 with a missing contract (C3 reports it), form-associated-controls credited C3 with form association it did not compare, playwright-worker said S1 fails a component with no views (SB-0127 made them optional), test-first, figma-fidelity, comment-minimalism and forge-me-a-skill overstated what S1, the design-figma skill, hammock review and H3 cover. H5 also read check IDs from file names and gated on a path instead of the catalog source flag.
**Decision:** A rule or skill names a check only for what that check enforces, and an honest manual caveat stays legal. H5 now flags a caveat only when the same paragraph names a check in the `CHECKS` registry (harness/checks/run.mts), validates every cited check ID against that registry, and runs only where `catalog.source` is true, like H4 and C6. C3 now holds form association both ways: `accessibility.formAssociation.value` true needs a form-associated class (`FormAssociated(` or, for a submit button, its own `static formAssociated = true`), and a class extending `FormAssociated(` needs the field set to true. H3 now fails a loose file beside `SKILL.md` in a canonical skill; hammock's default-mode example moved to `hammock/assets/`. The overstated texts were corrected to match.
**Why:** A false enforcement claim is worse than an honest caveat: an agent trusts the check and skips the review the caveat asked for. A ban on a phrase cannot tell the two apart; a check reference beside the caveat can.
**Watch out:** H5 cannot read meaning: it cannot prove a cited check enforces the sentence around it, so a reviewer still reads new claims against the check's code. A caveat and a check in separate paragraphs pass by design.

### SB-0169 · 2026-12-13 · Lifecycle acceptance is the Status and Approved-by fields
**Status:** proposed
**Context:** `sketchbook migrate lifecycle-decisions` wrote its lifecycle records with text that only fits a proposal ("this record proposes that status so a person can accept it", "(after a person accepts it)", "then set Status to accepted and add Approved-by"). All 38 migrated records (SB-0129, SB-0130, SB-0131, SB-0132, SB-0133, SB-0134, SB-0135, SB-0136, SB-0137, SB-0138, SB-0139, SB-0140, SB-0141, SB-0142, SB-0143, SB-0144, SB-0145, SB-0146, SB-0147, SB-0148, SB-0149, SB-0150, SB-0151, SB-0152, SB-0153, SB-0154, SB-0155, SB-0156, SB-0157, SB-0158, SB-0159, SB-0160, SB-0161, SB-0162, SB-0163, SB-0164, SB-0165, SB-0166) were then accepted, so their text contradicts their fields. Accepted records are read-only and are not edited.
**Decision:** A lifecycle record is accepted by its fields: `**Status:** accepted`, plus `**Approved-by:**` for beta and stable. The proposal wording inside SB-0129, SB-0130, SB-0131, SB-0132, SB-0133, SB-0134, SB-0135, SB-0136, SB-0137, SB-0138, SB-0139, SB-0140, SB-0141, SB-0142, SB-0143, SB-0144, SB-0145, SB-0146, SB-0147, SB-0148, SB-0149, SB-0150, SB-0151, SB-0152, SB-0153, SB-0154, SB-0155, SB-0156, SB-0157, SB-0158, SB-0159, SB-0160, SB-0161, SB-0162, SB-0163, SB-0164, SB-0165, SB-0166 is template text superseded by this record and carries no meaning for their status. The migration template now uses state-neutral wording that stays true after acceptance.
**Why:** R1 and X1 already read the fields, not the prose; recording that keeps the 38 records valid without rewriting accepted history.
**Watch out:** Any other template that writes a decision must word its text so it stays true once a person changes the Status.

### SB-0168 · 2026-12-12 · Agent text earns its place: checks over prose, the Claude layer stays
**Status:** proposed
**Context:** An agent-text audit converted enforceable prose into checks (C6 contract tables, F2 Options tables, H4 local-only verification, H5 stale rule claims) and ran a blinded ablation (OpenCode only, two tasks, n=3 per arm). Scores did not separate (overall medians 9.25 / 8.8 / 9.5), and 245 of 247 advertised agent files were never opened. Applying the result literally deleted the shipped agent catalog, which `sketchbook init` and `harness add` install.
**Decision:** Keep the Claude layer and the agent catalog; they are the product, and the ablation exercised neither Claude Code nor the skills' own jobs (foundations, Figma, onboarding, review, a11y). Prose that restates a check or a source is generated from that source or deleted; skills keep only repo-specific judgment and link to standards instead of copying them. Recurring failures become checks or tests, not new prose.
**Why:** A rule an agent never opens costs context on every session; a check runs whether or not anyone reads it. But one client's ablation on two tasks cannot justify removing what other clients and other tasks depend on.
**Watch out:** A check that passes over an empty surface (e.g. 0 skills checked) is not evidence; future ablations must cover the client and the task a deleted file serves.

### SB-0167 · 2026-12-10 · Incident: R1's rename fallback trusted frozen catalog blobs over the project's current files
**Status:** incident
**Context:** Review round found the rename-survival mechanism (11f4acc6) passed `npm run check` and its own doc-comment invariant while violating it: `canonical()` preferred the frozen catalog blob (`harness/catalog/<name>/files/<hash>`) over the project's current file, so in installed projects a post-green non-rename edit to a component's implementation still satisfied R1's freshness gate (`sameRunInputs(green, unit.runInputs)`). It was only accidentally safe in this repo because `precheck` regenerates the catalog from live `src/` on every run — a regeneration installed projects don't run.
**Decision:** Fixed by making `canonical()` read the project's current file first (renames un-applied, prefix rewritten to `sb`) and digest that; the blob is a fallback only when the project file is absent, where the plain digest records `'absent'` and can never match a recorded green. R1 compares green against both the plain (`project`) and canonical digests. Tests drive the real R1 check against a real fixture and fail on the old code (`harness/test/evidence-catalog.test.mts`).
**Why:** A freshness gate must digest what ships in the project now, not what shipped with the package; a fallback for absent files must never become a substitute for present ones.
**Watch out:** When a reviewer-facing comment claims an invariant ("compares X too"), a reviewer must read the invariant, not just the diff — the check suite can pass while the invariant is unimplemented. Any future evidence fallback must state which side is authoritative (project state vs shipped blob) and be tested for the edit case, not only the rename case.

### SB-0166 · 2026-12-10 · Migrate Command: a lifecycle decision for stable
**Status:** accepted
**Component:** Command
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:4ee6e9442b89d13d7424b422f6124aa1470aa96a367157c57c462a36948ed044
**Context:** Command is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Command stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0165 · 2026-12-10 · Migrate Dialog: a lifecycle decision for stable
**Status:** accepted
**Component:** Dialog
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:e076fdbcea544f36e8371dc4e52738713fdcd411939490db2f9e05d19691b9d2
**Context:** Dialog is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Dialog stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0164 · 2026-12-10 · Migrate Sidebar: a lifecycle decision for stable
**Status:** accepted
**Component:** Sidebar
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:41b8447c7a7b7fc42e48d9befd6e2764d5533166d77b015cd098a6b2a6e5a0a2
**Context:** Sidebar is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Sidebar stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0163 · 2026-12-10 · Migrate Typography: a lifecycle decision for stable
**Status:** accepted
**Component:** Typography
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:be62a3241ea19338bad3770346cbcf1dba9bc12bb77eacd38639378a08b8ecf8
**Context:** Typography is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Typography stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0162 · 2026-12-10 · Migrate Toggle Group: a lifecycle decision for stable
**Status:** accepted
**Component:** Toggle Group
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:4a7605b8df2e0609dfaf7f80b3e75e7f179727ab1c483ab1482dbeee2841faae
**Context:** Toggle Group is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Toggle Group stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0161 · 2026-12-10 · Migrate Toggle: a lifecycle decision for stable
**Status:** accepted
**Component:** Toggle
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:eed03d32ff01343e49bf33bdec1701d500eeb1ac6b9fd6b194bad67b36830a22
**Context:** Toggle is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Toggle stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0160 · 2026-12-10 · Migrate Textarea: a lifecycle decision for stable
**Status:** accepted
**Component:** Textarea
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:dc9c94d319ff56192c4393bbb003d3d4e5bb7da8dc6e54bc36c93cfca9160b63
**Context:** Textarea is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Textarea stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0159 · 2026-12-10 · Migrate Tabs: a lifecycle decision for stable
**Status:** accepted
**Component:** Tabs
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:e9702e3512a40930d1e4bb76bf98cd894223d842b1de92469dae734450df4b25
**Context:** Tabs is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Tabs stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0158 · 2026-12-10 · Migrate Table: a lifecycle decision for stable
**Status:** accepted
**Component:** Table
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:9db1160620ab49698a47abbb570d72baa037d3e291af3ef8b452a2b9a627e846
**Context:** Table is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Table stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0157 · 2026-12-10 · Migrate Switch: a lifecycle decision for stable
**Status:** accepted
**Component:** Switch
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:20493d1cc0737c331342b51d34513a264d006132fd9f9325a226ebcd98a56c6d
**Context:** Switch is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Switch stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0156 · 2026-12-10 · Migrate Spinner: a lifecycle decision for stable
**Status:** accepted
**Component:** Spinner
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:10b7c9f1256145df030d8797930508328ad47d6bbf5dca51a8a1a82a15b14141
**Context:** Spinner is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Spinner stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0155 · 2026-12-10 · Migrate Slider: a lifecycle decision for stable
**Status:** accepted
**Component:** Slider
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:15fb2d8d8dcaaefd214c20996c2341232140b3a5d2b4c74e36ae22d995da14c0
**Context:** Slider is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Slider stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0154 · 2026-12-10 · Migrate Skeleton: a lifecycle decision for stable
**Status:** accepted
**Component:** Skeleton
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:7b7fa2a3ad31957c508df40a50a6c558ff36da68dd4a4116a5af91928dc7fb19
**Context:** Skeleton is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Skeleton stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0153 · 2026-12-10 · Migrate Separator: a lifecycle decision for stable
**Status:** accepted
**Component:** Separator
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:0f6c993c3e3e5dfa2dd2b7420495779ab393d614709aa66acac0f55b8bc331b8
**Context:** Separator is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Separator stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0152 · 2026-12-10 · Migrate Scroll Area: a lifecycle decision for stable
**Status:** accepted
**Component:** Scroll Area
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:03f98f5114fbf001bc3916de8b6ec2ba58024dedf53c0ff4deb32da8d2bd5ed6
**Context:** Scroll Area is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Scroll Area stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0151 · 2026-12-10 · Migrate Radio Group: a lifecycle decision for stable
**Status:** accepted
**Component:** Radio Group
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:9d3df519a40a310522fb42dc368d3b90eda7030be2a6b438020aa2c7060965e2
**Context:** Radio Group is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Radio Group stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0150 · 2026-12-10 · Migrate Progress: a lifecycle decision for stable
**Status:** accepted
**Component:** Progress
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:406a25f25cccf43c3b55d6e34c4c93ff0296ebf8e2680776291b944b6b3112f1
**Context:** Progress is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Progress stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0149 · 2026-12-10 · Migrate Pagination: a lifecycle decision for stable
**Status:** accepted
**Component:** Pagination
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:373e4f49a47f6418b0d2ca537016559f116c98640b81a0390571c251140ab2dc
**Context:** Pagination is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Pagination stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0148 · 2026-12-10 · Migrate Native Select: a lifecycle decision for stable
**Status:** accepted
**Component:** Native Select
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:70048360968a293caf87d2916594f3b3640ecf351ef3ad91975557655fac194d
**Context:** Native Select is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Native Select stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0147 · 2026-12-10 · Migrate Label: a lifecycle decision for stable
**Status:** accepted
**Component:** Label
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:e15335369a105dc02fe00d4bc8880c417704ee76c744d3400a62d17226835cbb
**Context:** Label is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Label stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0146 · 2026-12-10 · Migrate Kbd: a lifecycle decision for stable
**Status:** accepted
**Component:** Kbd
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:5a32210ee901af58681704d2d6f8602ac160d18a49cfeefb9ed8c3c7dd6cfa4a
**Context:** Kbd is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Kbd stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0145 · 2026-12-10 · Migrate Item: a lifecycle decision for stable
**Status:** accepted
**Component:** Item
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:8814e83ec14136d9700b610040882b330a826046123a6abea11de67682c9d06a
**Context:** Item is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Item stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0144 · 2026-12-10 · Migrate Input Group: a lifecycle decision for stable
**Status:** accepted
**Component:** Input Group
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:e350ef6e6145b443a8848e95bb54f3a038ccde3a03cd24e380652194fa8e1af6
**Context:** Input Group is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Input Group stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0143 · 2026-12-10 · Migrate Input: a lifecycle decision for stable
**Status:** accepted
**Component:** Input
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:52918af23abeb901348fc4cfab542028b25351b8b4e5e660335278333641306a
**Context:** Input is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Input stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0142 · 2026-12-10 · Migrate Field: a lifecycle decision for stable
**Status:** accepted
**Component:** Field
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:156962dc3829eea125cc6bdff357086192911a367c061b461bd052fa6c558091
**Context:** Field is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Field stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0141 · 2026-12-10 · Migrate Empty: a lifecycle decision for stable
**Status:** accepted
**Component:** Empty
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:0bb0e71d1b77f6cfcff70299dba2dd1d4f8747666a83b1a5ebd69c9e15f3ff45
**Context:** Empty is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Empty stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0140 · 2026-12-10 · Migrate Direction: a lifecycle decision for stable
**Status:** accepted
**Component:** Direction
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:04cbd5966b1a7d2eb2bfef6908a5994a1416e9153d817e9506ef483e1059d871
**Context:** Direction is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Direction stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0139 · 2026-12-10 · Migrate Collapsible: a lifecycle decision for stable
**Status:** accepted
**Component:** Collapsible
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:17bf8d2cbf9419c76f414c477d0fab990af653f6425dd773826caa644b8e28bc
**Context:** Collapsible is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Collapsible stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0138 · 2026-12-10 · Migrate Checkbox: a lifecycle decision for stable
**Status:** accepted
**Component:** Checkbox
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:8c2421ddf56c2c282ad868082d78adf9de976a950baab2b02567eb5c307aef83
**Context:** Checkbox is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Checkbox stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0137 · 2026-12-10 · Migrate Card: a lifecycle decision for stable
**Status:** accepted
**Component:** Card
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:16d85c365a2e3b6ab8f678d7dc0eeacec0ddbb9fe662802a92472c557a501e9d
**Context:** Card is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Card stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0136 · 2026-12-10 · Migrate Button Group: a lifecycle decision for stable
**Status:** accepted
**Component:** Button Group
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:33ff2360b4009517632155f4ec405c6fd99699e0fb567b147e6dfb29085da3dd
**Context:** Button Group is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Button Group stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0135 · 2026-12-10 · Migrate Button: a lifecycle decision for stable
**Status:** accepted
**Component:** Button
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:f6f4a75c8c6e8f1be63d0b0044770150445d68ad92cf809df1a7b9de540d3b15
**Context:** Button is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Button stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0134 · 2026-12-10 · Migrate Breadcrumb: a lifecycle decision for stable
**Status:** accepted
**Component:** Breadcrumb
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:e69ec77824a72df5f16ee8fed2670b321f8d8e37d80e81e9c00dcfe197acc1a2
**Context:** Breadcrumb is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Breadcrumb stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0133 · 2026-12-10 · Migrate Badge: a lifecycle decision for stable
**Status:** accepted
**Component:** Badge
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:d768ef75fb28322951733ca6869894e0cbbf6b5df02f313d89b1dd2e7fd8c634
**Context:** Badge is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Badge stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0132 · 2026-12-10 · Migrate Avatar: a lifecycle decision for stable
**Status:** accepted
**Component:** Avatar
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:00ec4a71ed172df328d0b4a791b568e22247d3045968a31487267263c1dc1477
**Context:** Avatar is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Avatar stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0131 · 2026-12-10 · Migrate Aspect Ratio: a lifecycle decision for stable
**Status:** accepted
**Component:** Aspect Ratio
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:3ff6974e249b49ccc9171e40220c37b2ed906a72fa718c25ae90a504482afc8e
**Context:** Aspect Ratio is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Aspect Ratio stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0130 · 2026-12-10 · Migrate Alert: a lifecycle decision for stable
**Status:** accepted
**Component:** Alert
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:39547c7212d368eca849cd885c6775374a65b2eff3bc10b5ea3f2b71c0ea477b
**Context:** Alert is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Alert stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0129 · 2026-12-10 · Migrate Accordion: a lifecycle decision for stable
**Status:** accepted
**Component:** Accordion
**Target-status:** stable
**Approved-by:** Davecelot
**Contract-digest:** sha256:cee9a74d4661008ef492fca8d1b2c2bd864505f955f3539a39896759d979eb9e
**Context:** Accordion is stable from before decisions governed statuses; this record proposes that status so a person can accept it.
**Decision:** Accordion stays stable, authorized by this accepted decision (after a person accepts it).
**Why:** The migration proposes; only a person accepts, and no approver is synthesized.
**Watch out:** Check the Target-status still matches the registry and contract, then set Status to accepted and add Approved-by for beta and stable.

### SB-0128 · 2026-12-10 · The OpenCode plugin publishes stable directly, verified on packed artifacts first
**Status:** accepted
**Component:** Sketchbook
**Context:** The runbook previously published a plugin prerelease to npm, then verified, then published stable. npm's automated review gates every publish, and the prerelease added a second review wait and a second auth round without catching anything the packed-artifact verification missed.
**Decision:** Ship `@usesketchbook/opencode-plugin` stable directly. Before publishing, verify the packed artifacts against a real OpenCode install (sandbox scenarios when available, otherwise a manual pass). A prerelease on `--tag next` remains available for genuinely uncertain changes, such as an untested plugin SDK surface, but is the exception. The CLI is still published first; the changelog runbook is unchanged.
**Why:** One review wait and one auth round per release; npm's own validation screens each version.
**Watch out:** npm validation delays installability, not correctness — a version may show "Validating" for a while after publish; never publish a dependent package whose version range cannot resolve yet.
**Evidence:** docs/opencode-plugin-release.md

### SB-0127 · 2026-12-09 · Statuses are authorized by accepted decisions and recorded verification, not by outputs
**Status:** accepted
**Supersedes:** SB-0123
**Component:** Sketchbook
**Target-status:** stable
**Context:** This supersedes SB-0123 in part: R1's output gates; the plan-approval and evidence records stand. Check R1 held beta/stable to output artifacts: stories files, a complete design realization, parity-audit and a11y-audit reports, and an `Approved-by:` line inside the latest audit. A component could reach stable without any executable verification record, and a verified one could be blocked by a missing design file. Audits and design output are materializations, not evidence of behavior.
**Decision:** Contracts and accepted decisions define intended behavior; code, tests, stories, design files, documentation and audit reports are materializations, and only design/documented outputs stay optional checks of their own consistency. `spec/decisions/DECISIONS.md` gains optional structured fields (**Component:**, **Target-status:**, **Approved-by:**, **Contract-digest:**) parsed by `harness/lib/lifecycle-decisions.mts`. R1 authorizes beta, stable and legacy code-only through: exactly one current accepted lifecycle decision per component, cited in the contract, naming an approver, and carrying a digest over the semantic contract (excluding `$schema`, status, version, realization metadata and the citation list) plus the bodies of the other cited decisions; a declared coded realization and behavior spec whose files exist; C3 parity; and a recorded green run (`spec/components/<name>/evidence.json`) whose fingerprint (contract digest + implementation + spec + test setup) is current — stable also needs every declared coverage entry matched by a recorded passing test. Deprecation and demotion need only an accepted decision. `realizations` becomes optional in the contract schema; `design.status: "out-of-scope"` stays parseable but authorizes nothing. `sketchbook promote` (follow-up) writes these records; `migrate lifecycle-decisions` proposes them for existing components.
**Why:** A status is then backed by what it claims: settled intent, an approver, and current deterministic evidence. Changing code or realization metadata no longer invalidates the product decision; changing the contract or a cited decision does.
**Watch out:** Until a component's decisions are migrated, R1 warns instead of failing (a missing lifecycle decision); `lifecycle.requireDecisions` turns the warning into an error. The records do not authenticate the approver. Existing beta/stable components need `migrate lifecycle-decisions` plus fresh green evidence before they satisfy the new gates.

### SB-0126 · 2026-12-01 · The OpenCode plugin SDK is a dev-only dependency and an optional peer
**Status:** accepted
**Supersedes:** SB-0125
**Context:** This supersedes SB-0125: its `tar` exception and audit-gate note; the upstream watch list stands only for anyone still depending on the plugin SDK directly. SB-0125 accepted the high `tar` advisory because the only path to it was the plugin workspace link: `plugins/opencode` → `@opencode/plugin` → `@opencode/util` → `pacote`/`arborist` → `node-gyp` → `tar`. The SDK is not a runtime payload of the Sketchbook plugin itself; OpenCode supplies it to the plugin it loads.
**Decision:** Move `@opencode/plugin` from the plugin's runtime `dependencies` to `devDependencies`, declare it as an optional peer dependency (`>=2.4.3 <3`), and keep the existing peer ranges for `@opentui/core`, `@opentui/solid` and `solid-js`. The plugin continues to import the SDK from the host it runs in. Bump the plugin to `0.1.3`. `npm audit --omit=dev` no longer traverses the SDK's development tooling chain, so the `verify` audit gate runs green without weakening the gate or adding an exception.
**Why:** The dependency belonged to the host contract, not to what the plugin ships. Modeling it as an optional peer keeps the SDK version the host chooses and removes the vulnerable tooling chain from the production dependency tree.
**Watch out:** A consumer that installs the plugin outside an OpenCode host does not get the SDK automatically and the plugin's value imports of `Plugin`, `Rpc` and `Tool` will fail. The plugin is still meant to be loaded by OpenCode, not used as a standalone library. If the SDK ever becomes a real runtime requirement without a host, reverse this and revisit SB-0125.

### SB-0125 · 2026-12-01 · The `tar` GHSA-25mm-r35j-6hgm advisory is accepted until upstream publishes a reachable fix
**Status:** accepted
**Context:** `npm audit --omit=dev` reports one high-severity advisory on `tar` (GHSA-25mm-r35j-6hgm, fixed in 8.0.0). The vulnerable `tar` is reached only through the workspace link: `plugins/opencode` → `@opencode/plugin` → `@opencode/util` → `pacote`/`arborist` → `node-gyp` → `tar`. No patched 7.x exists (7.5.24 is newest and affected), the fix is the `tar 8` major, npm silently drops root overrides for dependencies reached through workspace links (npm/cli#9659), and the newest upstream consumers (`node-gyp@13.1.0`, `pacote@21.5.3`/`22.0.1`) still require `tar ^7`. Nothing in the CLI or plugin source imports `pacote` or `tar` directly, so the exposure is inside the `@opencode/plugin` SDK's internal tooling chain.
**Decision:** Accept the single remaining high advisory and keep the `verify` audit gate red on it rather than weakening the gate or pinning npm flags. Remediate what is fixable now (`ws` via a root override, which does apply) and revisit when any of these land: a patched `tar 7.x`, upstream parents consuming `tar 8`, or npm fixing workspace-link override resolution. Do not publish a new release while the audit gate fails.
**Why:** No remediation mechanism available in this repository can change the `tar` resolution today; forcing a major bump would break the `^7` ranges upstream requires and leave a fragile, hand-maintained lockfile state.
**Watch out:** `npm audit fix` reports a fix as available but applies none for this case — do not trust that message here. The advisory affects plugin consumers through their own dependency tree, not through shipped Sketchbook code. Re-check after upstream releases before assuming the override still applies.

### SB-0124 · 2026-11-30 · OpenCode plugin as a native surface, versioned through a CLI capabilities manifest
**Status:** accepted
**Context:** Sketchbook ships the CLI, a reference library, and project guidance files. OpenCode V2 supports downloadable npm plugins that can add server tools, slash commands, skills, subagents, and TUI/Desktop surfaces. Building an OpenCode-specific plugin that mirrors CLI commands by hand would drift as the CLI changes, and reimplementing generators/checks in the plugin would duplicate the source of truth.
**Decision:** Build a separate `@usesketchbook/opencode-plugin` package for OpenCode V2. It is a thin, permission-aware adapter over the existing CLI: it discovers the project’s installed engine, calls `sketchbook capabilities --json` to load a versioned command manifest, and registers namespaced tools, skills, commands, subagents, TUI routes, and an experimental Desktop UI from that manifest. The CLI gains a stable `capabilities` command that returns the engine version, automation protocol version, JSON envelope version, and a machine-readable description of every command, its arguments, options, subcommands, mutation status, dry-run support, and project requirements. New commands that keep the same protocol can appear in the plugin without a plugin release; metadata changes or protocol breaks require a new plugin version. The plugin uses the project engine by default and carries a bundled fallback for `init` and empty directories. All project writes go through the CLI, dry-run previews are preserved, and OpenCode permissions compose built-in `edit`/`external_directory` checks with custom `sketchbook.*` actions.
**Why:** One engine stays the source of truth for every surface; the plugin can stay current automatically; users get a native OpenCode experience without giving up the CLI or project guidance; other clients can reuse the same manifest.
**Watch out:** The plugin cannot enforce security that OpenCode policies do not; `capabilities` must be validated before use; malformed or missing manifests must produce a clear compatibility error, not partial registration; the GUI plugin API is experimental and must not destabilize the server/TUI parts; the plugin must not write project or global OpenCode configuration during setup; project-owned skills and commands take precedence over plugin defaults.

### SB-0123 · 2026-11-22 · Plan approval and test-first are records the CLI writes and checks C4 and C5 verify
**Status:** accepted
**Context:** The planning gate was prose: plans said `Status: Approved under SB-0011`, tied to no revision, so a contract could change after approval unnoticed, a new session had to rebuild where the work stood from the conversation, and test-first order was a claim. The value benchmark (round 7) showed a deterministic hook fixing what written guidance did not (0/10 to 10/10).
**Decision:** `sketchbook approve <name> --by <person>` writes a frontmatter record to `plan.md` (who, when, SHA-256 digests of the contract without `$schema`, `status`, `version` and `realizations`, and of the plan body) and a snapshot, `approved.json`. The frontmatter also holds the handoff: `stage` (plan, test, implement, review, ready), `next`, `blocker`. Check C4 fails when a stage past `plan` has no approval or the approval no longer holds. `approve --diff` classifies a change against the snapshot: **mechanical** (explained by `spec/tokens/renames.json` or the prefix) carries by itself; **editorial** (`summary`, `aiHints`, `openQuestions`, `decisions`, plan sections other than Scope, Files, Test plan, Accessibility) may be carried by an agent with `approve --carry --reason` when `approval.triage` is on, using the change-triage brief and the client's smallest model, and a person confirms carried approvals in a batch (`approve --review`); **material** needs the person. `sketchbook evidence red|green <name>` runs the behavior spec and records the result with digests of the spec and the implementation files; a missing browser or server is a blocker that records nothing. Check C5 (when `features.testFirst`) fails past stage `test` without a red record, when the implementation is unchanged since red, or past `implement` without green. `evidence ready` is the done gate (stage review to ready: a current green run and clean C1–C5, A1, R1, S1 for the component); `evidence stub` runs the spec with the element never defined (`SKETCHBOOK_STUB_TAG`, `playwright/fixtures.ts`; `sketchbook upgrade` inserts that block into an existing project's fixtures file, and reports a rewritten one instead of touching it) and records which tests pass without it, for components whose test order cannot be proven. `approve --backfill --basis` gives the plans that predate this a record marked `test-first: unverified (pre-record)`; `approval.requireRecord` then makes a record mandatory. All of it is CLI and checks, so every agent client and a person without one get the same gate.
**Why:** Approval, resume and test order become facts the CLI verifies, not claims a model makes; the person reviews scope, not wording or renames; the gate costs no tokens.
**Watch out:** The records do not authenticate the person or judge whether a test failed for the intended reason. Agents never run `approve --by` on their own judgment or write `evidence.json`. Editorial classification uses plan headings. `approve --review` shows the saved contract values and plan sections for each carry, even after a commit. A mechanical rename cannot clear a pending review. The batch is confirmed only if all carries still match the current scope; an older carry without saved changes needs an explicit new approval. Red and green must use the same spec and test setup (including stories, fixtures, helpers and snapshots). If that setup changes, re-record red against the pre-change implementation. The backfill attests today's contract, not the original one, and cannot prove test order for those components (the history was rewritten). Untouched catalog installs need no plan; local and customized components do when `approval.requireRecord` is on.

### SB-0122 · 2026-11-17 · Component APIs speak the canonical vocabulary; no aliases
**Status:** accepted
**Supersedes:** SB-0078
**Context:** This supersedes SB-0078 in part: its "contracts keep their code names" and its alias list; the vocabulary, A1 and the design-file naming stand. SB-0078 kept the shadcn/ui code names behind aliases in `spec/api.json`, so code said `variant="default"`, `size="sm"`, `checked`, `error`, `invalid`, `open`, `value-change` while contracts, patterns and the design file said `primary`, `small`, `selected`, `errorMessage`, `validation`, `expanded`, `change`. Check A1 warned on 36 props, 3 events and 31 state keys. The package is not published yet, so a rename breaks no consumer.
**Decision:** Every component's public API uses the canonical names of `spec/api.json`, and no component prop, event or state key needs an alias (`aliases` keeps only `field-set.legend`, an element's label content): size `medium | small | large | tiny` (+ `icon-*`), variant `primary | secondary | tertiary | ghost` (Toggle and ToggleGroup `ghost | tertiary`), `selected` (Checkbox, Switch, Toggle; Toggle's `change` detail `{ selected }`), `readOnly`, `errorMessage` (attribute `error-message`), `validation` (`none | error`, Field, InputGroup), `expanded` (Collapsible, SidebarProvider; Dialog keeps `open`), `selection` (Accordion, ToggleGroup), events `change` (Accordion, Tabs) and `sb-toggle` (Collapsible, SidebarProvider), Button slots and parts `leading-icon` / `trailing-icon` (the anatomy names `icon-start` / `icon-end` stay: they name the design-file layers and token lookups), Typography `kind`, Alert `feedback` (`neutral | danger`). The three SB-0078 proposals (Toggle variants, Alert feedback, Typography kind) are confirmed. A state key is canonical as the kebab-case title or a key listed in `states.canonicalKeys` (`Focus`: `focus-visible`, the keyboard-focus `:state()` hook, and `focus-within`). Token names keep their steps (`button.height.sm`); `recipes.mts` maps canonical values to them (`tokenStep`). Extensions (`destructive`, `link`, `line`, `type`, …) stay.
**Why:** One name per idea in code, contracts, patterns and the design file; the alias count was debt that only grew harder to pay once the package ships.
**Watch out:** UI and theme still follow shadcn/ui, the API names do not: a shadcn example needs its names translated (`variant="outline"` is `tertiary`). Item and Empty media's no-box look reads `primary`. A consumer of a pre-release build must rename attributes and listen for `change` / `sb-toggle`.

### SB-0121 · 2026-11-17 · The design file may bind a spacing-scale step where the styles multiply the unit
**Status:** accepted
**Context:** ToggleGroup's gap is `calc(var(--sb-toggle-group-spacing-unit) * spacing)`; Onboarding uses `spacing="2"` (separate items) since the Nov 15 reflow fix. A design-file gap binds one variable and variables cannot multiply, so the set could only draw the joined bar, and check T4 refuses a contract token the styles do not use. Every spacing preset (`harness/standards/spacing.json`) is linear: step N is N x base and `space.unit` is step 1.
**Decision:** A library recipe may bind a step of the spacing scale (`space.N`) where the component's styles compute `space.unit x N`, and only for the pairs listed in `SCALE_BINDINGS` (`harness/lib/design/recipes.mts`, today `toggle-group: space.2`). ToggleGroup gets a design option `Spacing` (`0 | 2`, contract `$extensions["design.figma"]`): `0` is the joined bar, `2` draws separate items with every corner and border and the gap bound to `space.2`. FG9 (bindings are contract tokens) and FG12 / `parityOf` (bound tokens are styled) accept exactly those pairs; FG16 proves both looks.
**Why:** The value is exact in every brand (the scale is unit x N by construction), and nothing else in the drawn library leaves the component's own tokens.
**Watch out:** A custom spacing scale that is not linear breaks the equality; a new spacing value drawn in the file needs its step added to `SCALE_BINDINGS` and to the option's values.

### SB-0120 · 2026-11-16 · Gates run locally, not on GitHub Actions
**Status:** accepted
**Context:** `.github/workflows/ci.yml` (PR #18) ran on every PR and every push to main: checks on Node 22 and 24, and a Playwright job. By mid-November it had used 90% of the 2,000 free Actions minutes in the month. The owner wants the project to cost $0.
**Decision:** The workflow is removed and Actions is turned off for the repository. Every push runs the fast gates in `.githooks/pre-push`: the checks, the maintainer checks, `test:harness`, `typecheck` and `lint`. Before a merge, the owner runs `npm run verify` on a clean tree. It is the former CI list: check, harness tests, typecheck, the stale-output diff, lint, npm audit, the static Storybook and the component specs.
**Why:** Same gates, no hosted minutes. Splitting them keeps each push fast and saves the Storybook and Playwright minutes for the merge.
**Watch out:** Only the local Node and OS run now. Node 22 and Linux are no longer covered, and Linux CI is where #18 found a Dialog width assumption that macOS overlay scrollbars hid. Before a release, run `npm run verify` once under Node 22. `git push --no-verify` skips the hook; nothing on the server catches it.

### SB-0119 · 2026-11-16 · The harness is TypeScript, compiled in place
**Status:** accepted
**Context:** The components are strict TypeScript, but the harness (about 18k lines of `.mjs`: CLI, checks, generators, adapters, tests) is untyped and reads untyped JSON (contracts, brand config, tokens) in 62 files. Node's type stripping cannot run the installed CLI (it skips `node_modules`, and Node 22.12 to 22.17 needs a flag); 21 harness files locate the engine root and their data by a path relative to their own file.
**Decision:** Harness and `scripts/` sources are `.mts`, compiled by `tsc` (`scripts/build-harness.mjs`, `tsconfig.harness.json`) next to the source: `x.mts` becomes `x.mjs`, so every `import './x.mjs'`, `bin`, hook and doc path stays valid while `.mjs` and `.mts` files coexist during the migration. While a `.mts` still imports a hand-written `.mjs`, `tsc` (with `allowJs`) emits into `node_modules/.cache` and only the output of each `.mts` is copied next to its source, so the `.mjs` is never overwritten. A generated `.gitignore` per tree lists exactly the compiled outputs; a `.npmignore` makes the package ship them and not the sources; `harness/` also ships each module's `.d.mts`, so a project's `#harness/*` imports are typed. The Claude hooks (`.claude/hooks/`, `.claude/skills/*/hooks/`) compile the same way, and `settings.json` runs each through the hand-written launcher `.claude/hooks/run.mjs`: a fresh clone builds once on the first hook, and without output or sources a guard blocks the edit (exit 2) instead of letting it through. The build runs before `npm run check`, `generate`, `test:harness` and `sketchbook`, and in the pre-commit hook; there is no install-time script (B15). Types for JSON come from `spec/schemas` (`generated/types/`). The tool configs are TypeScript too (`prettier.config.ts`, `.storybook/*.ts`), so `engines` is `^22.18 || >=24`, where every supported Node strips types natively; `eslint.config.js` stays JavaScript with `// @ts-check`, type-checked by `npm run typecheck`, because ESLint 10 loads a `.ts` config only through jiti or an unstable flag (`docs/simplicity-debt.md`). Check H2 (source repo only: it skips where there is no `scripts/build-harness.mjs`) fails on any `.mjs` under `harness/`, `scripts/` or the hook folders that no `.mts` beside it compiles, except an allowlist kept in the check with a reason each: `scripts/build-harness.mjs` (bootstraps the build), `.claude/hooks/run.mjs` (the launcher), and `harness/lib/design/compare-runtime.mjs` and `harness/adapters/design/figma/verify-runtime.mjs` (inlined byte for byte into Figma scripts). Tests BH1 to BH8, H-L1 to H-L3 and the H2 case in `checks.test.mts` prove the pipeline.
**Why:** Types stop whole classes of errors at build time, but they are erased at runtime; compiling in place keeps the engine working from `node_modules`, with no loader, on every supported Node, and with no path rewrites.
**Watch out:** Running `node harness/...mjs` directly after editing an `.mts` uses stale output until `npm run build:harness`; a fresh clone has no compiled output until its first `npm run` of one of those scripts. Replaces the "compile to `dist/`" wording of the migration plan. A new hand-written module fails H2 until it is converted or allowlisted.

### SB-0118 · 2026-11-16 · Modal surfaces wrap Tab inside the page
**Status:** accepted
**Supersedes:** SB-0102
**Context:** This replaces only SB-0102's Watch out on native Tab and on a manual screen-reader pass; the rest of SB-0102 stands. SB-0102 accepted the native modal's Tab behavior: from the last control, focus may pass through the browser's own controls before coming back. The Sidebar drawer already wrapped with its own script. In the stable review of the overlays the owner asked for every remaining finding to be fixed at the source, this one included. SB-0102 also asked for a manual screen-reader pass, which SB-0113 replaced with automated screen-reader views.
**Decision:** Dialog and the Sidebar drawer keep Tab inside the page: Tab from the last control goes to the first, Shift+Tab from the first goes to the last. Both use one helper, `src/utils/focus-wrap.ts`. It lists the tabbable elements and treats focus inside a component's shadow root as focus on its host, so a slotted sb-input or the Dialog's built-in close button counts. The native modal still provides the top layer, the inert page, Escape and focus restore. Screen-reader checks for these components are the automated views and the Chromium accessibility tree (SB-0113), not a manual pass.
**Why:** The APG modal pattern and the reference wrap inside the page. One helper keeps the two overlays identical, and the next overlay can reuse it. Accepted by the owner on 2026-11-16.
**Watch out:** The helper wraps only at the ends; between them the browser's own order applies. The tabbable list is read again on every Tab press, so content whose tabbability changes stays current. A control that handles Tab itself and calls preventDefault keeps it.

### SB-0117 · 2026-11-15 · A page written from the components gets its outline checked when it is written
**Status:** accepted
**Context:** Value benchmark round 6: Sonnet built a settings page from sb-* components in 10 of 10 runs, and all 10 failed axe `page-has-heading-one` (3 also `landmark-one-main` and `region`). The Card contract already says to put a real heading inside sb-card-title; 7 sessions read it and ignored it. No run ran `sketchbook check`: they built the page and stopped, so a check they must remember to run does not reach them.
**Decision:** A PostToolUse hook on Edit, Write and MultiEdit (`.claude/hooks/page-outline.mjs`) reads the written file when it is `.html` or `.htm`, a full document (`<html` or `<body`) and uses at least one `<{prefix}-` element (prefix from `harness.config.json`, default `sb`). HTML comments are ignored. It requires a level-1 heading (`<h1`, or `role="heading"` with `aria-level="1"`) and a main landmark (`<main` or `role="main"`); on a miss it exits 2 with what to do and the axe rule ids, which Claude Code shows to the agent; otherwise it is silent. It ships in the Claude layer like the guard hooks. Approved by the owner on 2026-11-15.
**Why:** The gate fires at the moment the page is written, with no step for the agent to remember, and the message names the exact fix. Silent on success, it adds nothing to the always-on context (H1).
**Watch out:** It is a static check, not axe: it does not render the page, see shadow DOM, heading order or landmarks other than main, and a heading or main built by script is missed. It runs only in Claude Code sessions with the Claude layer installed; other agents, editors and CI do not run it. A fragment (no `<html` or `<body`) is never checked.

---

### SB-0116 · 2026-11-14 · A check never runs code the project brought, and an upgrade never overwrites without a yes
**Status:** accepted
**Context:** The project scan found that check H1 ran every hook command in the project's `.claude/settings.json` through `sh -c` with the full environment to measure its output, so `sketchbook check` or the pre-commit hook in a cloned, untrusted project ran that project's shell. `sketchbook upgrade --from <folder>` replaced harness-owned files, local edits included, without asking, while a git URL needed `--yes`. The package also ships its build tools as runtime dependencies.
**Decision:** H1 runs a hook only when it is `node "${CLAUDE_PROJECT_DIR}/.claude/<hooks|skills>/..."` on a file identical to the engine's copy, as `node <file>` (no shell) with only `PATH`, `HOME` and a scratch `CLAUDE_PROJECT_DIR`. Any other hook is not run and is reported as not measured. A folder upgrade that would write refuses without `--yes`, like a git URL, and lists the files. The build tools stay runtime dependencies: the package is the engine plus a reference library, and an app depends on the team's own package, which `init` creates with `lit` only (README).
**Why:** A check is something people run on code they have not reviewed (a fresh clone, a pre-commit hook); measuring context is not worth executing it. One confirmation rule for every upgrade source, with git as the undo. Splitting the package would cost a repository restructure for the minority who install the reference components directly.
**Watch out:** A team's own hooks still add to the always-on context but H1 no longer counts them: leave room in `contextBudget`. Editing a shipped hook makes it unmeasured until it matches the engine again.

### SB-0115 · 2026-11-14 · Link components drop script URLs from href
**Status:** accepted
**Context:** The project scan found eight elements that render a native `<a>` from an `href` prop (button, badge, item, breadcrumb link, pagination link, previous and next, sidebar menu button), bound straight into the template. Lit does not sanitize URLs, so an app that passes a user-supplied link renders `javascript:` as a script sink.
**Decision:** Every `href` goes through `safeHref()` (`src/utils/safe-href.ts`). It drops `javascript:`, `vbscript:` and `data:` URLs after removing the tab, newline and control characters browsers ignore inside a scheme, renders the `<a>` without `href`, and logs a console warning naming the URL. Every other value passes unchanged. A behavior spec per element proves a script URL is not rendered.
**Why:** A blocklist of the script-capable schemes closes the XSS sink without breaking legitimate links (`sms:`, `ftp:`, app schemes such as `slack:`) that an allowlist would refuse. This matches how React 19 and Angular treat `javascript:` URLs.
**Watch out:** A blocked link stops being a link: it leaves the tab order, which is visible in development through the warning. This is defense in depth, not a substitute for the app validating the URLs it stores. A new element that renders `href` must use `safeHref()` too.

### SB-0114 · 2026-11-13 · The Claude layer stays within +50% of a bare session
**Status:** accepted
**Context:** The value benchmark measured the Claude layer at about 16.7k tokens of fixed context per session and +18% to +88% cost per task over files plus the CLI, with QA depth as its only measured gain. The hammock hooks injected the whole skill at session start, on every prompt and in every subagent; every rule loaded in every session; review-rangers spawned 4 to 6 full agents per review.
**Decision:** The harness costs at most +50% per task over the same task with files and the CLI only. Always-on context is small and stable: hooks inject a short card once (session start, resume, clear, compact, subagent start), never per prompt; task-specific rules load by `paths:`; skill descriptions stay at most 400 characters; rarely used skills are slash-only. Agent briefs declare a model, and review committees are sized by risk. Check H1 enforces the description cap, the brief model and a byte budget for always-on context (`harness.config.json` `contextBudget`); `docs/research/value-benchmark/scripts/fixed-context.mjs` measures it, with one ablation arm per layer.
**Why:** Cost is the main pain point of the harness, and the measured overhead bought nothing outside QA depth. Anthropic's guidance and the upstream skills hammock came from (ponytail, caveman) inject once and load the rest on demand.
**Watch out:** A scoped rule is in context only once a matching file is read; skills that start such work name the rule so it still applies. The budget is bytes, a proxy; the benchmark is the real measure and should be rerun after a large change to the Claude layer.

### SB-0113 · 2026-11-13 · Screen-reader checks are automated as stored views of Chrome's accessibility tree; no manual pass
**Status:** accepted
**Context:** Command, Dialog and Sidebar each recorded a manual screen-reader pass (VoiceOver, NVDA) as owed before beta. The owner decided passes will not be run by hand and asked for an automated check across the whole harness. Playwright's own `ariaSnapshot` walks the DOM: it misses the accessible description, the modal state, `aria-activedescendant` and focus, and it lists the page behind a modal dialog, which a screen reader cannot reach.
**Decision:** The screen-reader view is read from Chrome's computed accessibility tree over the DevTools protocol (`screenReaderView` in `playwright/helpers/a11y.ts`): roles, names, descriptions, values and the announced states, after two frames so the tree is current. `aria-current` is read from the element, since the protocol has no property for it. Two layers store views as reviewable text: every story of every component and kit (`playwright/tests/screen-reader/stories.spec.ts`, views beside each component's spec in `__screen-reader__/stories/`, so `sketchbook add` carries them), and, for every component whose contract binds a key that changes what is announced, a behavior-spec test that presses those keys (`expectScreenReaderView`). Both fail on an unnamed control. Check S1 enforces it offline for every shipped component. The manual passes owed by Command, Dialog and Sidebar are replaced by these views.
**Why:** It covers what a manual pass mostly catches (name, role, state, description, focus, the active item, what a modal hides) on every change, in every project, with no screen reader installed.
**Watch out:** It is Chromium's tree only, and it is not speech: wording, verbosity, double speech, announcement timing and position in set ("2 of 3", absent from the protocol) are not checked. Speech-level tests (Guidepup driving VoiceOver or NVDA) stay an option for the composite widgets. A changed view is a review item, not an automatic pass: read the diff before `--update-snapshots`.

### SB-0112 · 2026-11-13 · A doc grid wraps into bands when a variant does not fit its cell
**Status:** accepted
**Context:** Review of Components · Overlays: the States grids of Dialog (Open: a 512 surface on its backdrop, 544) and Sidebar (Open: a 256 panel plus the trigger, 288) gave every column an equal share of the card, and the wide variants were cropped or overflowed, against SB-0091.
**Decision:** The blueprint gives each grid the fixed width of its widest variant (`drawnWidth`: width tokens, paddings and gaps; text, fill-width layers and nested instances count as nothing). The Figma adapter keeps as many columns per band as leave that width inside the cell padding (`matrixColumns`), and the grid draws band after band, each with its own head row; the verify expects the cells in that order. A grid that fits keeps one band, so the other docs draw as before. Fit-to-cell (SB-0090) still applies to components that reflow.
**Why:** A grid stays readable and complete at doc width without shrinking an example below its own width.
**Watch out:** The width is a lower bound from the default density; a variant wide only through its text or a nested instance is not seen, and a variant wider than one full-width column still takes the cell's width.

### SB-0111 · 2026-11-13 · The standard letter-spacing preset gains widest; breakpoints default to tailwind
**Status:** accepted
**Context:** font.letter-spacing.key (SB-0107) aliases font.letter-spacing.widest and size.breakpoint.narrow (SB-0110) aliases breakpoint.md. The standard letter-spacing preset had no widest step and breakpoints had no default, so `sketchbook tokens scratch`, a new project without those keys, or a switch to the standard preset dropped tokens the semantic layer aliases (harness tests K2, K15, K18).
**Decision:** The standard letter-spacing preset (the catalog default) gains `widest: 0.1em` (owner choice over re-pointing the key to `wide` or changing the default). Breakpoints default to the tailwind preset: a brand.config without `breakpoints` now emits breakpoint.* (harness/standards/resolve.mjs no longer skips it).
**Why:** Every preset a team can pick keeps the steps the shipped semantic tokens alias, so components installed from the catalog always resolve; both changes only add tokens.
**Watch out:** Existing projects gain five breakpoint foundation tokens and, on the standard preset, one letter-spacing step at the next generate; nothing existing changes value.

### SB-0110 · 2026-11-13 · New semantic token size.breakpoint.narrow
**Status:** accepted
**Context:** Sidebar switches to a drawer below a narrow viewport (sidebar contract Q4); the owner chose a token over a literal.
**Decision:** Add size.breakpoint.narrow (dimension) with base "{breakpoint.md}" (sketchbook tokens add).
**Why:** A role name ("narrow") lets components agree on one switch point while the foundation step stays replaceable through the breakpoints preset (SB-0109).
**Watch out:** CSS: light 0 changed, 1 added, 0 removed. Components using changed semantic tokens: none yet (Sidebar through sidebar.breakpoint).

### SB-0109 · 2026-11-13 · breakpoints uses the tailwind preset
**Status:** accepted
**Context:** Sidebar needs a viewport breakpoint, and media queries cannot read custom properties. The owner chose a breakpoint token with a build step over a documented literal (sidebar contract Q4).
**Decision:** brand.config.json breakpoints = { "preset": "tailwind" } (Five breakpoints) via sketchbook tokens preset breakpoints tailwind. Source: https://tailwindcss.com/docs/responsive-design. The style build (scripts/build-styles.mjs, also used by check G1 and sketchbook prefix) inlines a component length token written as `var(--sb-…)` inside an `@media` query with its resolved value; anything else in a media query fails the build. Scripts read the same token at runtime with getComputedStyle, so there is no second constant.
**Why:** The breakpoint follows the brand like every other foundation, stays checked by T4 (the component token is used) and needs no literal; inlining only media preludes keeps every other variable live.
**Watch out:** CSS: light 0 changed, 5 added, 0 removed. A changed breakpoint reaches components only after a rebuild (sketchbook generate or propagate), unlike other tokens that update live.

### SB-0108 · 2026-11-12 · Composite pitfalls found reviewing Command
**Status:** accepted
**Context:** The Command review (review-rangers, LOW: no blocker, accessibility risks) found pitfalls that will recur in every composite that filters slotted children or links roles across shadow roots (Select, Combobox, Menu, Sidebar).
**Decision:** (1) Element-reference ARIA (`ariaActiveDescendantElement`, `ariaControlsElements`) fails silently where unsupported, so a component that depends on it warns once in the console and its contract states the browser floor. (2) axe sees a combobox-to-listbox link only through an ID, so element-reference links need a scoped, counted exemption in the behavior spec, never a blanket rule filter. (3) A parent that re-filters on child changes must observe property sets too: child props it reads are reflected, and the observer includes `characterData` when text is a fallback value. (4) A focus design that moves the indicator to an active option must keep a visible indicator on the field when no option is active (WCAG 2.4.7).
**Why:** Each failure is invisible in a default run: the tests pass in Chromium, axe passes with the filter, and a framework setting properties never triggers the observer.
**Watch out:** Behavior specs for these composites read state with `expect.poll`, not one-shot evaluates, and keep one axe test per story; under load one-shot reads and multi-story tests time out.

### SB-0107 · 2026-11-12 · New semantic token font.letter-spacing.key
**Status:** accepted
**Context:** Command shows keyboard shortcuts with wide letter spacing (0.1em in the visual reference); no semantic token covered it (command contract Q1, approved by the owner).
**Decision:** Add font.letter-spacing.key (dimension) with base "{font.letter-spacing.widest}" (sketchbook tokens add).
**Why:** A role named for shortcut text lets Kbd share it later; it aliases the foundation step added by SB-0106, so it follows the letter-spacing standard.
**Watch out:** CSS: light 0 changed, 1 added, 0 removed. Components using changed semantic tokens: none (Command will use it through command.shortcut.letter-spacing). Short uppercase-free text only; not for body copy.

### SB-0106 · 2026-11-12 · typography.letterSpacing uses the tailwind preset
**Status:** accepted
**Context:** The standard preset stops at wide (0.025em); Command's shortcut text needs 0.1em (command contract Q1, approved by the owner).
**Decision:** brand.config.json typography.letterSpacing = { "preset": "tailwind" } (Six steps) via sketchbook tokens preset letter-spacing tailwind. Source: https://tailwindcss.com/docs/letter-spacing.
**Why:** The tailwind preset keeps tight, normal and wide at the same values and adds tighter, wider and widest, so nothing existing changes.
**Watch out:** CSS: light 0 changed, 3 added, 0 removed. Components using changed semantic tokens: none. Three new foundation variables must reach the design file (sketchbook propagate, then the Figma token scripts).

### SB-0105 · 2026-11-12 · color.primary set to #874F1B
**Status:** accepted
**Supersedes:** SB-0104
**Context:** The brand color is chosen by the person. #A71824 (red) read confusingly; #DA6403 (orange) failed the 4.5:1 text standard for brand links on white (3.62:1), so the check refused it. #874F1B passes every contrast pair without re-pointing any link token.
**Decision:** brand.config.json color.primary = "#874F1B" (sketchbook tokens set color.primary #874F1B). The 11-step brand ramp (50 to 950) is generated by the documented OKLCH method (harness/standards/rampMethods.json).
**Why:** The person chose the color; the ramp and the contrast pairs are generated from it, so every consumer that changes the brand gets the same checks (T6, F1) on its own color.
**Watch out:** CSS: light 11 changed, 0 added, 0 removed; dark 1 changed. Components using changed semantic tokens: avatar, badge, button, checkbox, empty, item, progress, radio-group, slider, switch. Brand text on white is checked by the contrast pair color.primary on color.background (T6, every mode).

### SB-0104 · 2026-11-12 · color.primary set to #A71824
**Status:** superseded
**Superseded by:** SB-0105 (the brand color changed twice before it was accepted)
**Context:** PROPOSAL: what prompted the change (roast finding, brand, product need).
**Decision:** brand.config.json color.primary = "#A71824" (sketchbook tokens set color.primary #A71824).
**Why:** PROPOSAL: the trade-off accepted, with the standard's source link.
**Watch out:** CSS: dark 2 changed, 0 added, 0 removed; light 2 changed, 11 added, 0 removed. Components using changed semantic tokens: avatar, badge, button, checkbox, empty, item, progress, radio-group, slider, switch. PROPOSAL: accessibility limits close to the edge, and who must review.

### SB-0103 · 2026-11-12 · Add Command
**Status:** accepted
**Context:** The docs site needs a search palette: a field that filters grouped pages, arrows to move, Enter to go, an empty state, shown inside a dialog. The visual reference's Command covers it.
**Decision:** Add Command (spec/components/command/) as eight elements sharing state through context (the dialog version is the composition sb-dialog > sb-command, not a part). DOM focus stays in the search field (role combobox); the active item is exposed with aria-activedescendant set as an element reference (ariaActiveDescendantElement) from the field to the sb-command-item host, plus ariaControlsElements to the listbox. Filtering is built in (every term must appear in value or keywords, case and accent insensitive, document order kept) and can be turned off with filter=manual. Choosing fires sb-select with { value }. A polite status announces the result count. Not form-associated: the search text is never submitted.
**Why:** SB-0009 rules out ID references across shadow roots, and moving DOM focus to the items breaks typing; element references from a shadow root outward resolve, as Tabs already relies on. A built-in substring rule meets the docs need with no consumer code; manual leaves room for remote search without an API change.
**Watch out:** Screen-reader output for element-reference aria-activedescendant needs a manual pass (VoiceOver, NVDA). Deviations from the reference: Home/End move the caret (APG), matches are not ranked, the active item adds an inset ring (accent fill alone is about 1.1:1), the shortcut on the active item uses accent-foreground. Two semantic tokens are missing (list maximum height, shortcut letter spacing).

### SB-0102 · 2026-11-12 · Add Dialog
**Status:** accepted
**Context:** The docs site needs a modal search palette (a Command inside a Dialog), and edit and confirm dialogs come next. The library has no overlay yet.
**Decision:** Add Dialog (spec/components/dialog/) as eight elements: `sb-dialog` (owns `open`, fires `sb-toggle` and a cancelable `sb-cancel` before Escape or a backdrop click closes), `sb-dialog-trigger` and `sb-dialog-close` (role-less wrappers around a slotted control), `sb-dialog-content` (the surface, built-in close Button with `hideCloseButton` and a translatable `closeLabel`), `sb-dialog-header`, `sb-dialog-footer`, `sb-dialog-title`, `sb-dialog-description`. The surface is the platform's modal dialog (`<dialog>` with `showModal()` in the content's shadow root, slotted content). The title names it and the description describes it through element references (`ariaLabelledByElements` / `ariaDescribedByElements`), with an `aria-label` copy of the title where unsupported; host `aria-label` on the content names a dialog with no title. The title host is a level 2 heading through ElementInternals.
**Why:** The native modal dialog gives the top layer, an inert page, Escape and focus restore with no focus-trap script (SB-0007, native first). SB-0009 rules out ID references across shadow roots; element references from a shadow root out to the light DOM resolve, as Accordion's region already relies on. Alternatives: a script focus trap with a portal (re-implements the platform), compose-only close (no visible close by default, against the APG).
**Watch out:** Native Tab from the last control may pass through the browser's own controls before wrapping (the APG and the reference wrap inside the page). A native modal does not lock page scroll, so the component locks the document element while open. `<form method="dialog">` does not close it. The backdrop and max-width tokens exist (color.overlay, size.dialog.max-width). On narrow screens the footer stacks in DOM order (the visual reference reverses it). Deferred: non-modal, alert dialog, sheet, animation, sticky header and footer. Screen-reader output for the element-reference name needs a manual pass (VoiceOver, NVDA).

### SB-0101 · 2026-11-12 · Add Sidebar
**Status:** accepted
**Context:** The docs-site shell needs a navigation sidebar: a named landmark with a header, labelled groups of links, the current page marked, optional collapse, and an off-canvas drawer on narrow viewports. SB-0030 kept sidebar layouts out of the kits until the component exists.
**Decision:** PROPOSAL: add Sidebar (spec/components/sidebar/) as eleven custom elements with the reference's names: provider, sidebar, header, content, footer, group, group label, menu, menu item, menu button, trigger. The provider owns the wide-viewport `open` state (alias of `expanded`, as Collapsible) and shares it through context (SB-0007); `collapsible` is `offcanvas` | `none` (extension). The panel is one native nav landmark named by `label`; menus are lists of links with `aria-current="page"` on the active one; groups are named by their label through element references; the trigger is a disclosure button that references the panel through `ariaControlsElements`, never an ID (SB-0009). Below the breakpoint the panel becomes a native modal dialog drawer (inert page, Escape, focus back to the trigger).
**Why:** It is the smallest set the docs shell needs plus what is cheap and coherent; a provider keeps the trigger outside the panel without ID wiring; native nav, links and dialog give the semantics without scripts. Deferred: end side, floating and inset looks, icon collapse, rail, actions, badges, skeleton, sub-menus, cookie persistence, keyboard shortcut.
**Watch out:** The surface, panel widths and backdrop use their own tokens (color.sidebar, color.sidebar-foreground, color.sidebar-border, size.sidebar.width, size.sidebar.drawer-width, the color.overlay shared with Dialog). The breakpoint is a token, not a literal: sidebar.breakpoint (size.breakpoint.narrow, SB-0110) is inlined into the media query at build time and read at runtime by the provider (SB-0109), so a changed breakpoint needs a rebuild. `collapsible=none` still gives a drawer on narrow viewports (the reference turns it off).

### SB-0100 · 2026-11-12 · New semantic token size.brand.mark
**Status:** accepted
**Context:** The brand icon mark sits in the Figma doc headers; at size.icon.xl (24) it was too small to read, and that token sizes every icon in the system.
**Decision:** Add size.brand.mark (dimension) with base "{size.56}" (sketchbook tokens add).
**Why:** A dedicated token lets the mark grow (44 or 56) without resizing icons; the Header keeps its other tokens. The mark is a logo, not an icon, so it does not follow the icon scale.
**Watch out:** CSS: light 0 changed, 1 added, 0 removed. Components using changed semantic tokens: none. The mark is decorative (empty alt in Storybook, no text role); the header title still names the doc. Switching to 44 means changing the alias to {size.44}.

### SB-0099 · 2026-11-11 · A project runs the engine from node_modules, Claude installs the staged Claude layer, and an existing app adopts the design system as a folder
**Status:** accepted
**Supersedes:** SB-0098
**Context:** SB-0098 (proposed) copied the engine into every new project as a workaround and listed its follow-ups: the engine from node_modules, adopt mode, repair when init runs again, the schemas out of the team's `spec/`, trimming the inherited decision log, and a publishable package name. The person also asked that the Claude layer not be written into `.claude/` directly: Claude should install it, so a team's existing `.claude/` is merged with judgment, and `init` should say so.
**Decision:** (1) A new project depends on the engine package (devDependency; its name is read from the engine's package.json, its spec is `^<version>`, a source checkout's `file:` path, or `--engine <spec>`). No `harness/` or `scripts/` is copied: the engine reads its own files (schemas, kit index, icon catalog), the project's npm scripts call `sketchbook` (new `generate` and `selftest` commands), the pre-commit hook runs `node_modules/.bin/sketchbook check`, and Playwright files import the engine through the subpath import `#harness/*`. (2) The Claude layer (skills, commands, rules, hooks, their settings) is staged in `move-to-.claude/` with an `INSTALL.md` written for Claude: copy, merge `settings.json` by hook command without removing the team's entries, run H1 and `doctor`, delete the folder. `init` ends by naming that step; H1 checks the staged layer and warns until it is installed; `doctor` reports it. (3) `init --adopt` in an existing app builds the design system in `design-system/` (or `--dir`), adds one `<folder>:check` npm script to the app's package.json in its own indentation when absent, never sets the app repository's hooks, and says what line its own hook can call; without `--adopt` a folder with files is still refused. (4) `init` again in a project, with no options, repairs: it restores missing harness-owned and setup files, reports edited ones, never overwrites, and sets `core.hooksPath` at a repository root. `upgrade` without `--from` in such a project refreshes the harness-owned files from the installed engine (after `npm update`). (5) The schemas stay in `spec/schemas/` here; checks and commands read the installed engine's copies, and the manifest lists the six files as exact harness paths so a project's editor-hint copies are refreshed (pinned globs no longer protect exact harness paths). (6) A new project's decision log starts empty and receives only the default decisions its installed contracts cite, again on every `add`; new team decisions are numbered after every default id.
**Why:** The engine in node_modules makes `npm update` the upgrade and keeps engine code out of team repositories, with nothing lost: the sandboxed retest runs every command, the commit gate, typecheck, the behavior tests and the harness's own tests from the installed package. Claude, not a script, is the right installer for a `.claude/` folder a team may already own. A design system kept in its own folder is the common monorepo shape and never writes over an app's files.
**Watch out:** Until the package is published, pass `--engine <tarball|git URL>` (simplicity debt, 2026-11-11). In an app repository the design system's hooks fire only in a Claude Code session started in its folder (`move-to-.claude/INSTALL.md`). Renaming the package is one edit to package.json's `name`.

---

### SB-0098 · 2026-11-11 · The first CLI install copies the engine into the project; an existing repository gets a design-system folder
**Status:** superseded
**Superseded by:** SB-0099 (the engine now runs from node_modules; the copy was the interim step)
**Context:** SB-0097 (proposed) wants the engine to run from node_modules. The baseline (docs/research/cli-distribution-baseline/) and a code read found about 15 places that reach engine files through the project instead: the pre-commit hook (`node harness/checks/run.mjs`), `check --fix` (relative script paths), the build scripts' main guards (`scripts/build-barrel.mjs`, `build-styles.mjs`), `harness/cli/docs.mjs` and `known.mjs` (write beside themselves), `upgrade` (needs `harness/manifest.json` in the project), check K1 (`harness/kits/index.json`), the schemas in `spec/schemas/` (read by `checks/run.mjs`, A1, `brand`, `tokens`, and named by every contract's `$schema`), `lib/icons.mjs` (resolves `lucide-static` from the project), the Playwright helper and two foundation specs (import `../../harness/lib/`), the npm scripts and the slash commands (`node harness/cli.mjs`). Separately, in an existing product repository `init` overwrote the app's `src/index.ts` and check P1 failed on the app's own CSS (baseline F17, F18).
**Decision:** (1) Until those places resolve from the engine, `sketchbook init` in a new or empty folder copies the harness-owned files (`harness/manifest.json` "harness") from the installed package into the project, with the project template (`harness/templates/project/`, the former test skeleton, kept equal to this repo by R1), a neutral `harness.config.json` (design off, `catalog.source` false, `harnessVersion`), a project `package.json` (the engine's scripts and dependencies, without `prepare`), `CLAUDE.md` and a generated `docs/harness.md`; it builds all of it in a stage beside the folder, runs every check there, and moves it in only when they pass. `upgrade` keeps managing the copied files through the manifest. (2) In a folder that already has files and no `harness.config.json`, `init` writes nothing and offers `--dir <folder>`: the design system lives in its own folder inside the repository. (3) `init` sets `core.hooksPath .githooks` only when the project is a repository root (it runs `git init` when there is none); inside another repository it leaves that repository's hooks alone and says the commit gate is not active. (4) The package ships `harness/`, `scripts/`, the Claude layer and `.githooks`, and the engine's run-time imports are dependencies. (5) Project commands outside a project answer "Not a Sketchbook project" with the init fix, and check H1 runs the Claude-layer guard in every project.
**Why:** A copy behaves exactly like the clone that works today, so nothing the harness guarantees is lost while the CLI becomes the way in; moving to node_modules is then a refactor of known places, not a precondition. A separate folder is the only way to add the harness to a product repository without writing over its files until adopt mode exists.
**Watch out:** Follow-ups, each its own decision: the engine from node_modules (the places above), adopt mode for existing repositories (barrel path, P1 scope, per-file ownership of `.claude/`), repair when `init` runs again, the schemas out of `spec/` (baseline F10), trimming the inherited decision log (`docs/simplicity-debt.md`), and a publishable package name. Unverified: whether Claude Code started at an app's root loads `design-system/.claude/`; until it is, open Claude Code in the design-system folder (init says so).

---

### SB-0097 · 2026-11-11 · One sketchbook init installs the whole harness from the package, then explains it
**Status:** accepted
**Superseded in part by:** SB-0099 (the Claude layer is staged in `move-to-.claude/` for Claude to install instead of being written into `.claude/`; adopt mode exists)
**Context:** Today a team gets the harness only by forking or cloning this repo. The npm package ships `harness/cli.mjs` without its imports, `upgrade` protects `.claude/settings.json`, and nothing creates a project. A baseline run of the CLI in an empty folder, an existing product repo and a clone (docs/research/cli-distribution-baseline/) records 26 findings, among them a crashing package (F1, F2), no project skeleton (F3), non-atomic `init` and `upgrade` (F6, F7), inactive hooks (F13, F14), and an overwritten app entry point in an existing repo (F17).
**Decision:** (1) `sketchbook init` is the only setup command and always installs everything the harness needs: engine, Claude layer (rules, skills, commands, agent briefs, hooks merged into `.claude/settings.json` by key), git hook (`core.hooksPath`), quality setup (Storybook, Playwright config and helpers), adapters, config and spec skeleton. There is no partial install; a feature a team does not use is turned off in config (for example `adapters.design.tool: none`), not left out. `--start` still chooses only the content (components, kits, foundations). (2) After installing, `init` explains everything it installed, grouped by area, generated from the install manifest and the existing frontmatter: in the terminal, in a generated `docs/harness.md` and in the `--json` envelope. (3) `init` runs `npm install` and `playwright install chromium` itself, shown in the dry run; external needs it cannot install (MCP servers, Node version) are listed with the exact command and verified by `doctor`. (4) The engine runs from `node_modules` and is never edited by the team; the Claude layer is copied into the project and is the team's to edit, with install-time hashes so changes are detected. (5) Running `init` again in a Sketchbook project repairs only: it restores missing harness files and reports edited ones, never overwriting them; `upgrade` stays the way to a newer version and reads from the installed package. (6) The first version runs in an empty or dedicated folder. Existing product repos get an adopt mode later, in which the harness owns a sub-tree and never the app's own files. Once accepted and built, this supersedes the parts of SB-0048 (ownership and upgrade source) and SB-0045 (catalog as the only install source) that it changes.
**Why:** Starting from a fork is an extra step that the CLI can remove without weakening anything: one command that always installs the complete harness cannot produce a partial harness, so every guarantee (checks, guards, hooks, the pre-commit gate, the command-name guard) holds in every project. Generating the explanation from what was installed keeps it true.
**Watch out:** The baseline must be fixed first in this order: packaging (F1, F2), project templates that never copy this repo's config (F3, F12), one transaction for `init` with a dry run that tests the same preconditions (F5, F6, F7), shared component source and schemas that a project can receive (F9, F10), and how catalog citations of SB decisions resolve in a new project (F11). The guard that every `sketchbook` command named in `.claude/` exists must run in every project's `npm run check`, since an edited Claude layer and a newer engine can drift. Acceptance test: `init` in an empty folder reproduces this repo's harness-owned files.

---

### SB-0096 · 2026-11-11 · Design-file-only options are a namespaced extension of the contract, and the generators draw them
**Status:** accepted
**Supersedes:** SB-0095
**Context:** SB-0095 added options to five sets in place (Tabs, Breadcrumb, Card, Item, Table), and the recipes and registry could not express them, so a rebuild or `sync describe` would have dropped them. Contracts are closed (`additionalProperties: false`), so an exception had no sanctioned place. The doc spec for design systems keeps its kinds closed and gives one namespaced `$extensions` hatch; An open-schema design system leaves its schema open and writes design-only axes as free text, which nothing checks.
**Decision:** Supersedes the "Watch out" of SB-0095 only (the options existed only in the file); the rest of SB-0095 stands. A contract may carry one extra section, `$extensions`, whose keys are dotted namespaces (check C1). The `design.figma` namespace holds `options`: `{ name, kind: boolean | enum, default, shows, reason, set? }`. A boolean is a show switch for the layers its `shows` names (`*` matches within a layer name); an enum is a variant axis (Tabs `Active`). `set` names an element set. Every option needs a `reason`. The library model draws all optional layers, binds each shown layer to its switch with the declared default, and fails when an option shows no layer. A layer under an option is explained by that option in the parity report; other design-only layers stay in `spec/api.json` `layers`, and the Card `Action` slot is a region. Code generators, stories and specs ignore the section.
**Why:** A design-only exception belongs to one component and needs a reason a check can read; a closed contract with one namespaced hatch keeps the code-facing fields strict (an open schema cannot say what is an exception), and the options are no longer lost on rebuild.
**Watch out:** The five contracts changed, so their design realizations need a fresh read-back (`sync verify-library`, then `sync realize`). The gap in the Table's first cell (select, avatar, name) is bound to `Table/Cell/padding`: the kit uses `space.stack.sm`, which is the same value (`space.2`), and a Table token keeps the binding inside the contract (FG9, FG12). If the two ever diverge, the Table needs its own token and styles for it.

### SB-0095 · 2026-11-11 · The library round: Tabs, Breadcrumb, Card, Item and Table gain the options the stories use, edited in place
**Status:** accepted
**Context:** SB-0094's parity check listed what the library could not draw: a third tab and a selected second tab, a middle breadcrumb item, a card header action, an item avatar, and a table with more rows, columns, status badges and a person cell. The person asked for them to be fixed in the library, in place.
**Decision:** Added to the existing component sets, so every instance keeps working: TabsList gets a Third switch and an Active axis (1, 2, 3); Breadcrumb gets Middle and Ellipsis switches and a `link-middle` item; Card gets an Action slot in a header row (hidden until a layout fills it); Item gets Avatar and Icon switches and an `avatar-media` layer; Table gets Row 3 to 6, Column 4 and 5, Status text and Status badge, Person, Select and Wide first column switches, and a hidden spacer cell for the wide column. Item's default and muted variants have a transparent border, and Empty is centered, as the code and the recipe say. Pattern layouts name these through `show`, `text` and a layout `axes` extra (`{"Active": "2"}`), and the runtime accepts a variant name that starts with the requested one, `key@end` to right-align a text layer, and shows a slot only when the layout fills it.
**Why:** The gaps were in the library, not the layouts; a layout cannot draw a part its component does not have, and an instance cannot be resized or reordered below its own level.
**Watch out:** These edits are in the file, not yet in the generators: the component recipes (`harness/lib/design/recipes*.mjs`) and the API registry (`spec/api.json` layers, properties and axes) do not know them, so a rebuild of those sets would drop them and `sync describe` / `sync realize` will report drift until they are updated (debt log). 12 of 21 pattern states match Storybook after this round.

### SB-0094 · 2026-11-11 · Patterns in the design file follow the source, then the code, then Storybook, and a parity check proves it
**Status:** accepted
**Context:** The eight pattern kits were drawn in the design file from `pattern.json` layouts, and the person found them "too different" from Storybook: pages not centered, footers and badges not at the end, wrong heading sizes, stacked buttons drawn as a row, empty placeholders leaving gaps, corners square on the outside of joined groups. A read-back of structure and text could not see any of it.
**Decision:** Order of authority is the source data (`pattern.json`, contracts), then the code (the story and kit CSS), then Storybook, then the design file; when they disagree the design file changes, and so does the layout if it contradicts the code. Layouts carry the CSS layout rules: `align` (`center-x`, `end`, `top`, `between`, `center`), `width` as a grid span, `height` (`hug`, `fill`), `rule` (a border hairline), `surface`, `hide`, and percentages for a named layer (`indicator: "66.67%"`). `sketchbook sync compare` renders every state from Storybook, reads the drawn screens back and diffs texts (missing, extra, moved, order, content edges); `docs/design-docs/parity.md` is its report. A difference no layout can fix is a library gap, recorded with `sync stamp note`. Joined groups (ButtonGroup, ToggleGroup) bind their outer corners to the component's radius token after any segment is hidden. Pasting runs through a runtime stored once in the file's plugin data, so a pattern call carries only its own data.
**Why:** Storybook is what people see and the code is what ships; a design file that only matches its own spec drifts without anyone noticing, and a corner bound to a literal or the zero token breaks the radius mode the file exists to show.
**Watch out:** Eight of 21 states match today; the rest differ by library gaps listed in each pattern's progress note (Tabs triggers, Card header action, Item avatar, Table rows and cells, Breadcrumb items, Empty and AspectRatio content, right-to-left mirroring of library parts). Fixing those is a follow-up that edits the library in place. Rule: `.claude/rules/figma-fidelity.md`.

### SB-0093 · 2026-11-10 · The nested radius rule covers containers only; the anatomy tree steps down per level
**Status:** accepted
**Context:** Follow-up to SB-0092: the anatomy tree nested `radius.surface` inside `radius.surface`, and the Guide's Sync status listed repo folders. The person confirmed the rule is for containers, not pills, and that the folder line is not needed.
**Decision:** Anatomy nodes take a radius by depth: `radius.surface`, `radius.control`, `radius.small`, `radius.xsmall` (deeper stays xsmall). The inset (`space.inset.md`) has no token pair that adds up, so the rule there is "each inner container is one radius step smaller". Pills, swatches and the logo keep their own radius. The Guide drops "Where things live".
**Why:** An outer corner is always the larger one; a shared file lists no repo folders.
**Watch out:** FG29 checks the tree list descends and that tags stay `radius.pill`.

### SB-0092 · 2026-11-10 · Doc headers sit inset with concentric corners, name no repo path, and the Guide shows the last sync date
**Status:** accepted
**Context:** Review of the docs (clearest in dark mode): every Header touched the edges of a square Doc, so a rounded cover sat on a sharp frame; the header line showed a repo path (`spec/components/<name>/contract.md`), which leaks the repo layout in a shared file; the Guide's Sync status showed a token hash nobody can read.
**Decision:** A rounded layer inside another has the smaller radius, outer = inner + the inset between them. The Doc gets `radius.large` (14) and a Top wrapper with `space.inset.sm` (8) around the Header, which gets `radius.small` (6). The header line is the fixed shell label `header.link.label` ("Auto-generated from the agnostic framework"); the blueprint keeps the source path for `sketchbook docs`. The Guide reads "Last token sync: <date> UTC" from the sync stamp, adding a note when the spec changed since.
**Why:** Concentric corners read as one object; a shared design file should not expose repo paths; a date says how fresh the file is.
**Watch out:** Test FG29 resolves the three tokens, so a radius or spacing preset that breaks the sum fails the build and needs a new pair. The anatomy tree still nests same-radius boxes (`radius.surface` inside `radius.surface`).

### SB-0091 · 2026-11-10 · Batch 0 is "Actions", and no example in the design file may be cropped
**Status:** accepted
**Context:** Review of all component docs: the Pagination example was cut at both ends (a fixed 320 root holding 338 of links), and the "Core" page held Button, Input and Spinner, which share nothing but the order they were built in.
**Decision:** Batch 0 is "Actions" (Button, ButtonGroup); Input joins Text controls and Spinner joins Feedback and display, next to Progress and Skeleton. A component root hugs its content unless the content can reflow to a fixed width; an empty slot fills its parent; the library verify reports any variant whose content is larger than its frame; Theme matrix cells are 416 wide, room for the widest variant (Pagination at Spacious density) inside the cell padding.
**Why:** A cropped example documents a component that does not exist; a page named after its role helps people find a component.
**Watch out:** A wider component than 368 at Spacious needs a wider matrix cell (`MATRIX_CELL_WIDTH`); a doc grid gives a wide instance the cell's width, which only works for components that reflow.

### SB-0090 · 2026-11-10 · Accessibility is highlighted in every renderer, fields fit their grid cell, and a component doc reads without a design tool
**Status:** accepted
**Context:** Core review of SB-0089: the accessibility attributes did not stand out in the code or the rules, Input instances spilled out of their grid cells (and the Error state sat higher than the others), and the person asked that the doc be part of the tool-agnostic design (the ASCII spec) and work from the CLI, not only as a Figma lesson.
**Decision:** The blueprint marks what to highlight, tool-neutral: `accent` on the Rule cells and `marks` ([line, start, end] of every `role`, `aria-*`, `aria*` property and `tabindex`) on each code card; the shell token is `code.highlight` (`color.info`, 4.95:1 or more on `color.muted` and `color.card` in both modes). In a grid, content sits at the top of its cell and an instance wider than the cell takes the cell's width. `sketchbook docs <component>` prints the doc in the wireframe notation of `docs/design-docs/` (terminal color for the highlight), `--json` the blueprint any adapter reads; `docs/design-docs/anatomy.md` and `components.md` carry every rule.
**Why:** One thread from contract rule to implementation, readable at a glance; a grid stays a grid whatever the component width; the design is defined by the spec and the blueprint, and Figma is one renderer of it.
**Watch out:** Fit-to-cell relies on the component's own auto layout to reflow; a set built with fixed children would clip, so each batch is checked by eye.

### SB-0089 · 2026-11-10 · Component docs show Variants and States grids from the library set, and accessibility as contract rules plus the real source
**Status:** accepted
**Context:** The component doc blueprint drew one matrix from the contract's `variantMatrix`, whose names are code names, while the library sets use the registry's Figma axes, so instances could not be found; and Button alone has 220 variants. In the Core pilot review the person asked for one frame per anatomy part, for real code instead of rules styled as code, and for wider pills.
**Decision:** `componentDoc` reads the library model (`libraryModel`): a Variants grid of the look axes at rest (first look axis as rows, last as columns, middle ones joined in the row) and a States grid (first look axis as rows, Rest plus each other state value as columns, only that axis changed); with fewer than two look axes only the States grid is drawn, its Rest column being the variants. Element sets (`spec/api.json` `sets`) are drawn in their component's doc as an Elements section. Anatomy is a frameless Tree whose outermost part is the container. Accessibility is a Rule/Contract table from the contract, then one CodeBlock per source file holding, verbatim, the class members that set a role, `aria-*` or `tabindex`, in the design font of `font.family.code`. Tags take `tag.padX` (`space.stack.md`) left and right. `sketchbook sync components <batch>` writes the pastes and a read-only verify that checks every cell's variant.
**Why:** The grids keep every look and every state readable at doc width (Button: 48 + 30 cells instead of 220), with names that resolve to the drawn variants; the real source shows how accessibility is implemented, which the contract states only as rules.
**Watch out:** A component that sets its semantics outside class members (a module-level helper) shows no code block; Card, AspectRatio, Kbd, Typography, Empty, Badge and Direction set none today.

### SB-0088 · 2026-11-10 · The Theme matrix shows every set under the corner combinations, plus a Live column
**Status:** accepted
**Context:** The Theme matrix was specified for batch 0 only (Button, Input, Spinner) as preview cards, and the docs renderer could not draw component instances. UI decisions are reviewed on this page before any documentation, so it has to show the whole library under the theme axes.
**Decision:** `themeMatrixDoc` builds a Live column (no mode pinned) and the corner combinations, every theme axis at its first and last value (8 today: Light/Dark x Sharp/Pill controls x Compact/Spacious), and one row per drawn set with its representative variants: the first non-state axis varied, every other axis at its first value, at most 6. The Figma renderer (`sketchbook sync theme-matrix`) pins every axis collection on each cell, not on whole columns, so rows stay aligned under any density; rows are split over several pastes and a read-only script checks the pins and the instance counts.
**Why:** The corners are the extremes of every axis, so most problems (contrast in dark, clipping in compact, radius in pill) show there; the Live column covers any other combination without drawing all 24.
**Watch out:** A new theme axis doubles the corners; a set whose first non-state axis has many values shows only the first 6 (Typography shows H1 to Blockquote).

### SB-0087 · 2026-11-10 · Avatar fallback and group count use border gray with foreground text
**Status:** accepted
**Context:** The fallback and the group count followed shadcn's `bg-muted` with `muted-foreground` text. Our `muted` is neutral-50 (SB deviation for muted-foreground contrast), so the circle read as transparent on white and disappeared on muted panels.
**Decision:** `avatar.fallback.bg` and `avatar.count.bg` point at `{color.border}` (neutral-200 light, neutral-800 dark); their text points at `{color.foreground}`. A deviation from shadcn.
**Why:** A visible but light gray, as the review asked; `muted-foreground` on neutral-200 is 3.77:1, below the 4.5:1 text minimum, while `foreground` passes in both modes.
**Watch out:** `color.border` is used here as a fill; if the border color is retuned, the avatar fill follows it.

### SB-0086 · 2026-11-10 · Content regions are native slots, free with a few preferred components
**Status:** accepted
**Context:** Regions people fill with their own content (a card's body and footer, an open accordion's content, a tab panel, row actions) were drawn as sample text, so placing real content meant detaching the instance or covering the sample.
**Decision:** `spec/api.json` `regions` registers each region (`<component>.<layer the recipe draws>` with a slot name, a meaning and optional preferred component folders; A1 checks the preferred names). The tool-neutral model turns the layer into a slot named after it (Figma ties the layer name to the property), keeps the anatomy part for parity, and strips any property binding or exposure inside it. The Figma finish adds one SLOT property per set with the region's meaning as its description and the preferred components' keys as preferred values, with no minimum or maximum, and links the region's frame in every variant; verify expects a SLOT layer with that reference. Regions now: Card Content and Footer (prefers Button), Accordion and Collapsible Content, Tabs Panel, Empty Content, ScrollArea, AspectRatio and Direction Content, Item Actions (prefers Button). AspectRatio and Direction draw a content frame filling the box, since a slot cannot be the top layer; Item draws its actions row (`item.actions.gap`, no longer drift) with a sample Button. Recorded as the `content-regions` aspect (`native-slot`) in `spec/figma-practices.json`.
**Why:** A slot takes any layer without detaching, so the instance stays linked to the library; preferred values point to the usual content without forbidding the rest.
**Watch out:** Nothing inside a slot can carry a property, so a sample there has no text property; a recipe that needs one must keep it outside the region. Linking a slot re-lays the variant out and can flip a stretched absolute layer (a focus ring) above it; finish resets flipped absolute layers and verify reports any left (this also caught and fixed the Avatar fallback, flipped since its first build).

### SB-0085 · 2026-11-10 · Nested library instances with properties are exposed, under readable names
**Status:** accepted
**Context:** Group components (ToggleGroup, ButtonGroup, FieldSet, FieldGroup, ItemGroup) nest instances of other library components. Closed, their properties could only be changed by selecting each nested layer, and the layers read as part names (`item`, `field-other`).
**Decision:** The tool-neutral model (`harness/lib/design/library.mjs`) marks every nested library instance whose component has properties (a variant axis, or a text, boolean or swap property) as exposed and names it after the component with its index among siblings of the same component (`Toggle 1`, `Button 2`). The Figma build sets `isExposedInstance` on it; verify reads the exposure back; parity counts an exposed instance as explained, so it needs no `spec/api.json` `layers` entry. An instance without properties (Spinner, Kbd) stays closed under its part name. Recorded as the `exposed-instances` aspect (`expose-with-names`) in `spec/figma-practices.json`.
**Why:** A designer sets each item of a group from the parent's panel, where the names say which item is which; exposing an instance with nothing to set would add an empty entry.
**Watch out:** A layer name is now generated for exposed instances, so a recipe must not rely on a nested instance's part name for property wiring.

### SB-0084 · 2026-11-10 · Underlined text has its own style, variables and text layer in the design file
**Status:** accepted
**Context:** The link underline on hover stayed code-only: formatting on a text layer bound to a TEXT property is shared by every variant, so underlining one Button label underlined all 220, and no style carried an underline.
**Decision:** Every typography role gets an underlined twin composite (`text-style.<role>-underline`, `textDecoration: underline`), pushed as its own variable group in Semantic - Typography and a text style with decoration UNDERLINE. A variant that underlines its label (a variant with its own `underline-offset`, today Button and Badge link on hover) draws a second text layer `<part>-underline` on the twin style, bound to its own TEXT property named in `spec/api.json` (`figma.underline`, "Underlined label text"); the regular label hides in that variant. Recorded as the `text-decoration` aspect (`twin-style-and-layer`) in `spec/figma-practices.json`.
**Why:** A separate style keeps the underline a system value instead of a hand override, and a separate layer and property keep each variant's formatting its own.
**Watch out:** Figma cannot bind the decoration offset to a variable, so `<component>.link.underline-offset` stays recorded as drift with that reason. Inline links inside body text (Empty, Item descriptions) are not drawn as twins.

### SB-0083 · 2026-11-10 · Zeros are bound by default in every generated design-file UI, with no command of its own (supersedes the command in SB-0082)
**Status:** accepted
**Context:** SB-0082 added `sketchbook sync zeros` to bind zeros in sets already drawn. Binding a zero is not a task to run: it is how every generated piece of UI is drawn.
**Decision:** One shared runtime (`harness/adapters/design/figma/zero.mjs`) is part of every script the Figma adapter writes: library build, finish and layout, the docs (guide and foundations) and the icons. Each binds the zeros it drew (0 padding, gap, counter-axis gap of a wrapping layout and corners of auto-layout frames, components and sets, and the unused sides of a one-sided stroke) to the semantic zero of its kind before it returns. `sync zeros` is removed. The library verify keeps failing on an unbound 0.
**Why:** A default cannot be forgotten; a command can.
**Watch out:** A future generator (a new doc kind, the theme matrix, component docs) gets the same behavior by including `ZERO_RUNTIME` and calling `bindZeros` on what it drew; FG21 fails for a generator that does not.

### SB-0082 · 2026-11-10 · Every zero the design file draws is bound (supersedes the scope of SB-0081)
**Status:** accepted
**Context:** SB-0081 bound only the zeros a component draws on purpose. In the file that left about 6,000 zeros typed as numbers (a frame's default padding and gap, square corners), so a designer inspecting a component saw no zero token applied.
**Decision:** Every frame and component the renderer draws binds each 0 padding, gap and corner (and the unused sides of a one-sided stroke) to the semantic zero of its kind, at build. `sketchbook sync zeros` writes a script that binds them in place in sets already drawn, without a rebuild (looks do not change). The library verify fails on any such 0 left unbound. Recipes no longer mark zeros one by one. Supersedes the "Watch out" of SB-0081.
**Why:** A zero is a value like any other; leaving most of them unlinked hid the tokens the user asked for.
**Watch out:** Instances are not touched (their values come from their own component). A frame with fixed width or height keeps its size; only padding, gap, corners and stroke sides are bound.

### SB-0081 · 2026-11-10 · Zero is a token: a semantic none step per kind, bound in the design file
**Status:** accepted
**Context:** Only the foundation had zeros (space.0, radius.none, border.width.0; opacity had none), so the semantic scales started above 0 and the design file wrote literal zeros where a component draws nothing on purpose: the square inner corners of a joined group, the unused sides of a one-sided stroke, the gap of a joined group. Figma reports those as unlinked values.
**Decision:** (1) The opacity standard gains a 0 step. (2) The semantic layer has one zero per kind: `space.none`, `border-width.none`, `opacity.none`, and `radius.square` (named square because `radius.none` is the foundation step and the layers share one namespace). They are in the semantic template a new install copies. (3) The Figma renderer binds every zero it draws on purpose to them (a `ZERO` map beside the layout tokens): square corners, unused stroke sides and joined gaps (`z` in a recipe). (4) The library verify ignores the zero variables in its node lines and reports any such zero left unbound. Practice `zero-values` adopts `bound-none-step`.
**Why:** Every value the file draws is then a token, scales read from 0, and a designer never second-guesses an unlinked 0.
**Watch out:** Frames whose padding or gap is 0 by default (nothing to space) are not bound; only zeros a component draws on purpose are. A team renaming a zero token renames it through `sketchbook tokens rename`, and the renderer's `ZERO` map follows the new name.

### SB-0080 · 2026-11-10 · Element sets and a checked design realization
**Status:** accepted
**Context:** The library had one Figma set per contract, so elements with styles of their own (the Field set, group, legend, separator and title; a Kbd or Item group; the ButtonGroup separator; the line Tabs list) were never drawn, and "the library is done" could not be shown: `realizations.design` stayed empty in every contract and nothing listed which styled tokens the file leaves out, or why.
**Decision:** (1) `spec/api.json` `sets` names the elements drawn as sets of their own, `<component>.<element>`; the set is `<component>/<element>` in every `sketchbook sync` command, named after its element (FieldSet), built from the element's anatomy and props with its component's tokens, and follows its component in every drawn list (describe, verify-library, layout). A1 refuses a set whose component has no such element. (2) `sketchbook sync verify-library --ingest <file>` records each set's read-back with the contract hash in `generated/design/library-verify.json`. (3) `sketchbook sync realize` writes `realizations.design`: the sets and their variant counts, one coverage line per set, and status complete only when every set read back clean against the current contract and every token the styles use is drawn or recorded in `realizations.design.drift` with the reason it is not. (4) Check D4 holds a complete realization to that, and fails a drift entry on a token the file now draws. (5) The contract hash that marks a component for redrawing leaves `realizations` out: writing the outcome back is not a change to draw.
**Why:** What is drawn, what is not and why is then recorded in the contract and kept true by a check, not by memory; a team removing or adding an element set changes the registry, not the renderer.
**Watch out:** Drift reasons are written by a person (or an agent with the person's review) in the contract; `sync realize` keeps them and only rewrites status, properties and coverage. A rebuilt set must be read back again before its component can stay complete.

### SB-0079 · 2026-11-09 · Design-file practices are registered in spec/figma-practices.json
**Status:** accepted
**Context:** How a component is drawn in a design file (state axes, optional parts, text properties, helper components, nesting, page layout, descriptions) was decided case by case while building the library, with assumptions. Three libraries were studied for their approach: Carbon v11, Helsinki 6.0.0 and a third product system that is not named in this repository.
**Decision:** (1) `spec/figma-practices.json` lists each aspect with the options the studied libraries use and the one Sketchbook adopts, with the reason; `sketchbook api practices [aspect]` shows it and check A1 fails on an adopted option that does not exist or a source that is not listed. (2) Adopted: State holds only interaction states, with validity, availability and on/off as their own axes; optional parts and text use the registry's content names (`Description`, `Description text`); helper components only when a piece is shared by two or more components; composed parts nest the library component; the contract's visible content is drawn; one Library page; descriptions are sectioned and generated. (3) The third source is cited only as `reference-c`, with no name, link or component names; its approach is written as Sketchbook's own. (4) A Figma component description is generated from contract.md, contract.json and the registry, never written in the file.
**Why:** The approach is recorded once, checkable and open to change per aspect, instead of living in a build script or in my assumptions; the descriptions are what a design tool's MCP hands to an agent, so they must come from the source files.
**Watch out:** The studied files were read for approach only; nothing is copied. An aspect's adoption can change by a new decision, and the sets already drawn follow it only when rebuilt (the improvement step).

### SB-0078 · 2026-11-09 · One API vocabulary, registered in spec/api.json and checked by A1
**Status:** accepted
**Context:** Prop names, values, state keys, event names and the property names in the design file were spelled several ways (`readonly`, `checked` and `pressed` for the same idea, `sm | lg` next to `small | large`, a different Figma property list written by hand in each contract). Nothing in the harness knew what a valid name was.
**Decision:** (1) `spec/api.json` is the vocabulary: canonical props (`variant` as `primary | secondary | tertiary | ghost`, `feedback`, `size` as `tiny | small | medium | large`, `selection`, `validation`, and the booleans `disabled`, `readOnly`, `selected`, `indeterminate`, `expanded`, `open`, `loading`, `required`), content (`label`, `leadingIcon`, `trailingIcon`), interaction states (`Rest | Hover | Focus | Press | Loading`; look-changing booleans are their own `False | True` axes in a design file, Disabled only at Rest) and events (`change`, `input`, `click`, plus custom events carrying the element prefix). (2) Where a component's code spells a name differently, `aliases` map it, with a value map; deliberate component-specific names are `extensions`, each with a reason. Contracts keep their code names, so check C3 and the web components are unchanged: nothing breaks. (3) Check A1 fails on any prop, value, event or state key that is not registered and warns with the alias count; `sketchbook api list|check|explain` shows the table. (4) The design adapters take property and value names from this registry, not from text written per contract.
**Why:** One file defines what each name means and how it is drawn, so Figma, docs and code stop drifting; keeping the code names behind aliases makes the gap visible and measurable without a breaking change.
**Watch out:** An alias is debt: the count should only go down, and migrating a component's API means removing its aliases in the same change. Entries marked `proposal` in the registry (`orientation`, the typography `kind`, Alert's `feedback`, the `ghost` mapping for Toggle) are not confirmed.

### SB-0077 · 2026-11-09 · Icons are a layer: spec/icons.json, one Figma component set per icon
**Status:** accepted
**Context:** Components use Lucide icons, but the SVGs were inlined in 21 story files and the design file had no icons at all, so a component with an icon slot had nothing to swap in.
**Decision:** (1) `spec/icons.json` lists the icons the system uses (Lucide, ISC): name, category, aliases and the SVG geometry. It is team-owned; `sketchbook icons list|add|remove` edits it, and `add` reads `lucide-static` (a devDependency) so a design sync needs no dependency. (2) `sketchbook sync icons` writes use_figma scripts that draw an `Icons` page: one component set per icon named `category / name`, a `Size` variant per `size.icon.*` token (`sm`, `default`, `lg`, `xl`; named by role so a preset change renames nothing), width and height bound to that token, one `Vector` child per variant with only a stroke, bound to `color.foreground`. One drawing scales with the size and so does its stroke, as in code. (3) An icon already on the page is kept, so a re-run only adds. (4) Components take icons through instance-swap properties (`iconStart`, `iconEnd`), never redrawn.
**Why:** One list means stories, contracts and the design file name the same icons; naming variants by token role keeps them stable when the icon-size preset changes; a stroke-only vector bound to a color variable lets the host component recolor it, like `currentColor`.
**Watch out:** The icons are not hand-tuned per size (a size is a scaled copy). Removing an icon from the catalog does not delete it from the design file. Categories are the team's own, not Lucide's.

### SB-0076 · 2026-11-09 · Figma file organization: Layer - Domain collections, every token reaches the file, styles fully bound
**Status:** accepted
**Supersedes:** SB-0075
**Context:** The first Figma push (SB-0075 (3)) named collections after the payload (Foundation, Mode, Shape, Density, Semantic, Component) and variables after token paths. The owner found it too messy next to a mature in-house design system, whose files group variables by layer and domain, colors by role and typography by text style, and bind text styles to variables. 69 tokens (durations, easings, em letter spacing) had no variable and shadows were effect styles with raw values.
**Decision:** Supersedes SB-0075 (3) only; the rest of SB-0075 stands. (1) Collections are `Layer - Domain`: `Primitives - Color`, `Primitives - Global` (hidden), `Semantic - Color` (Light/Dark), `Semantic - Shape`, `Semantic - Density` (one mode per preset), `Semantic - Global`, `Semantic - Typography`, `Components`. Variable names are the token path with capitalized groups (`Space/Inset/md`); semantic colors are grouped by role from their scopes (`Color/Background|Text|Stroke/*`); a preset's foundation steps sit under `Radius/Scale`; a text role's parts under the role (`Body/size`). Code syntax stays the CSS variable. (2) Every spec token reaches the file: durations and em spacing as numbers, easings as `cubic-bezier()` strings, all without scopes; `sync tokens` reports coverage and test F1 fails on any token left out. (3) Text styles bind family, size, weight, line height and letter spacing to `Semantic - Typography` variables (line height and letter spacing resolved to pixels, family a real font from `adapters.design.fonts`); effect styles bind color, offsets, blur and spread to `Elevation/<Step>/*` variables that alias `Shadow/*` primitives. (4) Role scopes on colors (fills, text, strokes, read from the token name). (5) `sync stamp tokens` saves what reached the file (`generated/design/figma/pushed.json`) and the next `sync tokens` writes only what changed (`--full` for all); scripts are compacted to stay under the 50,000-character call limit. The file was rebuilt once (old collections deleted with the owner's consent before anything was bound) and verified: 26,616 values over 24 combinations, 0 mismatches.
**Why:** Designers find a variable by layer and domain, not by payload origin; binding every style field means a token change reaches every text and shadow; full coverage means Dev Mode shows every token the code has.
**Watch out:** Figma names no longer equal token paths, so verify keys by collection and name from the model and maps back to tokens. The role of a semantic color comes from its name (`-foreground` is text, `border`, `ring`, `input` are strokes); a new color that fits neither is a fill until named otherwise. After this rebuild the upsert-only rule applies again: never delete a bound variable.

### SB-0075 · 2026-11-09 · Figma is the design tool; Penpot dropped; one variable collection per theme axis
**Status:** accepted
**Supersedes:** SB-0008
**Context:** Penpot was too slow for documentation at this size: every plugin call got slower with the shapes on the page, a call over about 40 seconds got the tab throttled, and a theme switch re-laid-out every bound shape (about 20 seconds per combination). The owner decided to drop Penpot entirely and go Figma-only.
**Decision:** Supersedes SB-0008 and the Penpot-specific parts of SB-0010, SB-0051 and SB-0074 (5). (1) The Penpot adapter, the `design-penpot` skill, the `from-design-file` starter and the `penpot` import format are removed; `tokens import --from dtcg` reads a folder of sets as well. (2) Tool-neutral design logic (token payload with theme axes, contracts, generic component plan, doc blueprints, stamp, read-back comparison, progress register) lives in `harness/lib/design/`; `harness/adapters/design/figma/` turns it into `use_figma` scripts. Stamp, verify and progress files are `generated/design/{stamp,verify,progress}.json`. (3) Variables: one collection per theme axis (`Mode`, `Shape`, `Density`; one mode per theme, the brand default first) and one single-mode collection per layer (`Foundation` hidden from publishing, `Semantic`, `Component`); a token lives in exactly one collection, aliases cross collections and resolve with the node's mode for the target collection, so a component variable follows Shape and Density. Every variable has scopes (none for foundation, line heights and font stacks) and WEB code syntax `var(--<prefix>-…)`. Typography composites are text styles bound to the size variable; shadows are effect styles. (4) Scripts upsert by name and never delete: a removed or retyped variable is reported, not recreated. (5) `sync verify` resolves every variable for every combination of modes in one read-only call (no canvas switching) and compares with the spec; D1 fails on a mismatch.
**Why:** Figma models theme axes natively (collections with modes, set per frame) and resolves cross-collection aliases per node, so one binding proves all 24 combinations; reading values instead of switching themes makes verify seconds, not minutes.
**Watch out:** A collection with several modes needs a paid Figma plan (the file must live in it). Deleting a variable in Figma unbinds every node that used it: rename with `sketchbook tokens rename`, never delete and recreate. Figma cannot bind a line-height ratio or a CSS font stack: text styles take the ratio as a percent and the first family of the stack Figma has (else Inter).

### SB-0074 · 2026-11-09 · Design files document themselves from one tool-agnostic shell; Mode, Shape and Density are theme groups
**Status:** accepted
**Context:** The first Penpot sync drew small `[sb] X . docs` panels beside each component on one page: no header, no container, no order, values typed in the renderer, and no way to see the system switch look. A reference file (the Android UI Kit) showed what good documentation is: one shell (Header, then Body), flex layouts everywhere, every fill and size a token, one page per area.
**Decision:** (1) The doc shell is data in `spec/design-docs.json` (regions, token roles, grid spans, a fading ring pattern in the Header, page order and flow) with a readable ASCII view in `docs/design-docs/`; a renderer never types a value (checks T7 and D3 keep every token real; `tokens rename` follows). The one absolute is `adapters.design.docs.width` in `harness.config.json`. (2) Docs sit side by side, left to right, on every page. (3) A component doc has a Matrix of its variants (real library instances, excluded combinations left visibly empty), an anatomy Tree of nested boxes, an accessibility CodeBlock on one left margin, and its tokens as Tags grouped by category; all content comes from the contract. (4) Look switching is three theme groups, Mode (brand.config modes), Shape (radius presets) and Density (density presets), generated from the standards catalog through the same brand and links engine the code build uses: each theme holds the linked semantic tokens plus the foundation tokens its presets change, and the brand's own preset is active. (5) `sync verify` activates every combination of one theme per group (24 today) and compares the values Penpot resolves with the spec computed for that combination; a mismatch fails D1.
**Why:** One shell makes every doc readable the same way and makes a second design tool a renderer, not a re-explanation; theme groups prove the tokens work (a bound shape re-themes live) without 24 hand-made copies; deriving values from the catalog means the design file and the code cannot disagree.
**Watch out:** Penpot limits (SB-0010 and `docs/design-docs/tool-mapping.md`): a long plugin call gets the tab throttled (draw docs in parts, one verify combination per call), `resize()` makes a board fixed so hug sizing must be set again, a gradient stop cannot be bound to a token (the pattern is stepped-opacity rings), and the system font stack is not available. A stale value can survive an interrupted theme switch: toggle a theme away and back, or re-sync. Components without a hand-written recipe are built by a generic planner from their contract (`generic.mjs`), which infers token bindings from names; check a new component's doc before trusting it.

### SB-0073 · 2026-11-09 · Skills own their agents; one skill standard (forge-me-a-skill)
**Status:** accepted
**Context:** The Claude layer packaged work two ways: ten skills in two frontmatter formats with free-form bodies, and four top-level agents in `.claude/agents/` that each belonged to one skill (contract-author already kept its phases as briefs in its own folder). The accessibility skill listed as needed (WCAG 2.2 checks tied to the Storybook a11y addon and the axe helper in the behavior specs) was missing.
**Decision:** Supersedes the agent locations in SB-0037 and SB-0043. (1) There is no `.claude/agents/`: a role another agent runs is a brief in the owning skill's `agents/` folder, launched with the `Agent` tool as a general-purpose agent whose prompt is the brief plus its inputs (`foundations/agents/` critic and mapper, `a11y-checker/agents/a11y-auditor`, `component-builder/agents/parity-auditor`, `contract-author/agents/` extractor, drafter, validator). (2) `forge-me-a-skill` defines one standard: frontmatter `name`, `description` with `Trigger:`, `metadata` (author, version, changelog, auto-invoke, allowed-tools); sections When to use, Critical patterns, Decision tree, optional extras, Commands, Resources; folders agents, assets, hooks, references, scripts. Every skill was rewritten to it, and `harness/test/claude-layer.test.mjs` enforces it. (3) `a11y-checker` joins, ported white-label and merged with the a11y-auditor.
**Why:** One place per role and one shape per skill: a reader (or an agent) finds a skill's roles, rules and commands in the same spot every time, and a test keeps it that way.
**Watch out:** A brief launched this way gets no tool allowlist from the platform; its `tools` frontmatter is a declared contract the launching skill tells the agent to keep, and the read-only briefs say what they never edit. `harness/manifest.json` keeps `.claude/agents/**` as harness-owned so `sketchbook upgrade` lists an older install's leftover agent files under "Gone upstream, kept here" instead of skipping them silently; delete them once the skill briefs are in.

### SB-0072 · 2026-11-09 · Incident: token staging and upgrades could overwrite the team's work
**Status:** incident
**Context:** The second review round found two data-loss paths that passed every check. Token commands (SB-0065) compared the live tree with the stage at the end of the run, then wrote the stage over every differing file and deleted every file the stage lacked: anything saved or created under spec, src, playwright, docs, .storybook, brands or the catalog while a command ran (an editor's autosave, a parallel agent) was reverted or deleted. `upgrade` (SB-0062) wrote `harness/manifest.json` like any harness file, so the first upgrade installed the upstream ownership rules and the second let upstream overwrite team and shared files, `package.json` scripts included (code execution).
**Decision:** Fixed by SB-0070 (staging works from a snapshot and refuses on conflict; upgrades never write the manifest or a pinned list of team files). Each path has a harness test that fails on the old code (K24, S36).
**Why:** A command that writes files must only write what it read and owns; a race or an upstream must not be able to widen that.
**Watch out:** Any new command that stages a copy follows the same rule: diff against what it copied in, check the target is unchanged before writing, roll back on error.

### SB-0071 · 2026-11-09 · init refuses before it writes; --yes never detaches the catalog
**Status:** accepted
**Context:** Review round: `init` with brand options regenerated without the stale-links guard token commands use (SB-0065), silently reverting hand edits to brand-linked semantic tokens; `init --start blank --primary "#ff0000"` exited 1 on the removal refusal after it had already written brand.config, the foundation, tokens.css and the snapshot. In the catalog source repo `--yes` (meant to confirm removals) also detached the catalog (SB-0061), and the detached repo kept the note "This repo is the source of harness/catalog".
**Decision:** Supersedes SB-0061 in part. (1) `init` plans the starter and runs every refusal before writing anything: removals need `--yes`; brand options, or a starter with a foundations patch, refuse while a linked token differs from its link unless `--yes` (a dry run lists them as `staleLinks`); a bad brand answer is refused before a prefix rewrite. `--yes` is now accepted with brand options alone. (2) In the source repo only `--detach-catalog` sets `catalog.source` to false, with the same loud warning; `--yes` never does. Detaching rewrites `catalog.note` to say what is true afterwards.
**Why:** A refused command must leave the tree as it was, and one flag must not confirm two unrelated risks.
**Watch out:** A team repo copied from Sketchbook now detaches only with `--detach-catalog`; scripts that relied on `--yes` keep the catalog tracked (G1 then asks for `catalog:build` after component edits). In the source repo `kits remove` still exits 1 until `npm run catalog:build` (logged in docs/simplicity-debt.md).

### SB-0070 · 2026-11-09 · Token staging diffs against its own snapshot; upgrades never take ownership from upstream
**Status:** accepted
**Context:** See the incident SB-0072: token commands wrote over and deleted files changed during the run; `upgrade` installed the upstream `harness/manifest.json`.
**Decision:** (1) `runPlan` copies the staged paths file by file and records each file's content hash. What changed is the stage against that snapshot, never against the live tree; a file deletion only reaches files that were in the snapshot. Before copying back, each target's live content must still equal its snapshot (or still be absent); otherwise the command exits 1, writes nothing and lists the files (`data.conflict`). Every target is backed up before it is written and all are restored on any error. (2) `upgrade` never writes `harness/manifest.json` or `.claude/settings*.json`, and never writes `brand.config.json`, `harness.config.json` (apart from `harnessVersion`), `package.json`, `package-lock.json`, `spec/**`, `src/**`, `brands/**` or `playwright/tests/**` even when both manifests call them harness-owned; they are listed as protected. The upstream manifest's glob differences are reported (`data.manifest`) for a merge by hand. Supersedes SB-0062 (1) in part: a widened upstream manifest no longer takes effect on a second upgrade.
**Why:** The snapshot is the only record of what the command read; ownership rules taken from the side being installed are no rules.
**Watch out:** A token command that races an edit to one of its own targets now fails and must be re-run. Legitimate ownership changes upstream need a hand edit of `harness/manifest.json`.

### SB-0069 · 2026-11-08 · The data table kit reflows at 320px
**Status:** accepted
**Context:** The full-house review (accessibility lens, Blocker A11Y-1) measured the Data Table kit at 320 CSS px: grid items kept the table's min-content width, so the scroll area never scrolled and the whole page did (main 522px wide), failing WCAG 1.4.10 Reflow. No kit spec ran at a narrow width. The owner approved the fix.
**Decision:** The kit's grid is one `minmax(0, 1fr)` column and its children may shrink (`min-inline-size: 0`), so only the table scrolls, inside `sb-scroll-area`. Its spec checks every state at 320px (no page overflow, title on screen) and that the table overflows its scroll area there.
**Why:** Zoomed and small-screen users must reach the title, search and main action without horizontal scrolling; only the table may scroll.
**Watch out:** Other kits and Foundations pages are not yet tested at 320px; the review found the Onboarding kit and five Foundations pages overflowing (open items).

### SB-0068 · 2026-11-08 · Harness tests run on a reference project built from harness-owned files
**Status:** accepted
**Context:** Review round: the harness tests (harness/test/**, replaced by `sketchbook upgrade`) built their fixtures by copying the team's live spec/, src/, docs/ and configs, so they assumed this repo's content (35 components, 8 kits, default semantic names, catalog.source true). After `init --start blank --yes` `npm run check` passed but `npm run test:harness` (run by CI) failed about 17 tests; after `--start library --yes` about 4; unlinking a token failed the templates test.
**Decision:** `fixture()` copies a reference project assembled once per test process (`harness/test/reference.mjs`) from harness-owned files only: a pinned skeleton in `harness/test/fixtures/reference/` (configs, registry, schemas, decisions, shared src/playwright/.storybook files), `golden/brand.default.json`, the semantic and brand-link templates through the generator, and every catalog component and kit installed as `add` and `kits add` do. Harness parts (`harness`, `.claude`, `scripts`, `.githooks`) come from the install. Tests about this repo itself (catalog.source true, single brand, its own docs) run only where `catalog.source` is true and skip elsewhere. S34 builds the reference with no team files present; S35 runs the affected tests after `init --start blank` and `library`.
**Why:** Harness tests prove the harness, not the team's current content; a team that starts blank or edits its tokens must still have a green CI.
**Watch out:** The skeleton is pinned: a catalog contract that cites a new decision needs it added to the pinned `DECISIONS.md` (X1 fails in the baseline until then), and a change to the shared src/playwright files reaches the tests only when copied there.

### SB-0067 · 2026-11-08 · Incident: motion specs assumed the default motion preset
**Status:** incident
**Context:** The proof matrix applied the Material-like motion preset; Accordion and Collapsible failed "height animates with the motion token" because the specs expected `0.2s`. Spinner and Skeleton also hard-coded `1s`/`2s` and passed only because the loop duration happened to match. SB-0054 moved lengths to tokens but not times.
**Decision:** A `tokenSeconds(el, token, factor)` helper resolves time tokens; the four motion specs compare against the component's own duration token. Verified on the default brand and under the Material-like preset (49 of 49 each).
**Why:** A spec that only passes for one brand is not white-label (SB-0019).
**Watch out:** No check flags a new hard-coded `'NNpx'` or `'N.Ns'` expectation yet; the proof matrix (several presets) is what catches it. Logged in docs/simplicity-debt.md.

### SB-0066 · 2026-11-08 · Token renames are logged in spec/tokens/renames.json
**Status:** accepted
**Context:** Review round: `sketchbook tokens rename` rewrote the project, but nothing remembered the rename, so a component or kit installed later from the catalog (still naming the old token) would break T7 with no way to translate it.
**Decision:** Every rename appends `{ "from", "to", "date" }` to `spec/tokens/renames.json` (created with `{ "$description", "renames": [] }`), oldest first. The file is a team-owned source like the other `spec/tokens` files (staged and copied back by token commands); T7 only checks its shape (a `renames` array of entries with two token paths and a `YYYY-MM-DD` date). Catalog installs read it to translate incoming components and kits (SB-0059..62, `harness/lib/renames.mjs`).
**Why:** A rename is a migration the rest of the system must be able to replay, and the log is the only place that knows the order.
**Watch out:** Editing or reordering the log changes how future installs are translated; only `sketchbook tokens rename` should append to it. A rename back (`b -> a` after `a -> b`) is two entries, replayed in order.

### SB-0065 · 2026-11-08 · Token commands stage, check, then apply; names the generator owns are reserved
**Status:** accepted
**Context:** Review round on `sketchbook tokens`: a dry run returned before the token checks, so it approved changes the real run then rejected; a real run wrote in place and left the tree modified (plus a proposed decision) when the checks or the build failed; an unrelated token command silently reverted a hand edit to a brand-linked token; a no-op re-run still proposed a record and listed unchanged files; `add`/`rename` could take a name whose CSS variable another token builds, or a path the generator makes under another brand (`rename color.primary color.brand` while primary is neutral); and `set` walked `__proto__`/`constructor` segments.
**Decision:** (1) `runPlan` applies every plan on a temporary stage (token sources and outputs plus the stories, specs, patterns, docs, brands, kits and catalog the checks read), regenerates, rebuilds tokens, brands, interface and catalog, and runs T1–T7, G1, F1 there. A dry run reports the result (`ok: false` with the errors when they fail); a real run copies back only files whose content changed, and only when the checks pass; a build error is reported with the underlying T1–T3 errors. (2) The decision record is proposed only after the checks pass and only when a file changed; `changed` lists exact files. (3) Before staging, a linked token whose value differs from its link refuses the command unless `--yes`; every command reports `links.changed` and `overrides` (kept, added, dropped). (4) `add` and `rename` refuse a path whose CSS variable another token builds, a path or group any implemented preset of any family generates, and the color ramps the generator owns (`brand`, `neutral`, `white`, `black`, every role ramp and accent); `add` validates `--type`, literal values and aliases first. (5) `__proto__`, `prototype` and `constructor` are refused as key or path segments.
**Why:** A dry run that predicts a different result than the real run, or a refused run that leaves half a change behind, teaches people to skip the dry run and to distrust the checks.
**Watch out:** Every token command now copies the project's token, source and catalog folders to a temp directory (seconds on a large repo; K18 takes about twice as long). The `--yes` flag now has two meanings (confirm `overrides reset --all`; let links overwrite hand edits). Reserved names are computed from the presets catalog, so a new preset can reserve a semantic name that exists today (T1 reports the clash).

### SB-0064 · 2026-11-08 · Contrast links never fall back silently; T6 holds links to their surfaces; one CSS variable per token
**Status:** accepted
**Context:** Review round on the token CLI: a color link whose ramp had no step meeting the contrast target fell back to the preferred step without a word (`nearest(...) ?? pref` in `links.mjs`), so a stricter target could ship unreadable text with every check green; T6 only checked `contrast.json` and contract pairs, so a link's `alsoOn` surfaces and the declared pairs could drift apart; and two paths that differ only in dots and dashes (`size.control.sm`, `size.control-sm`) built the same CSS variable, the later one silently winning.
**Decision:** (1) A color link (solid, foreground or text) with no passing step keeps the preferred step and reports a missing entry naming the ramp, target and surfaces, so T7 fails and G1 warns, and `validateBrand` refuses a brand change that causes it. (2) T6 adds a text pair for every color link (not `foreground`) on each `alsoOn` surface, sourced from `spec/tokens/brand-links.json`, unless already declared. (3) T1 rejects two token paths, in any layers, that build the same `--<prefix>-…` variable.
**Why:** A promise the generator cannot keep must be visible where the checks look, and every promise a link makes about contrast is a pair T6 can prove.
**Watch out:** Under the default AA brand nothing moves (golden byte-identical). A brand with stricter fine targets now fails T7 until it picks a ramp with more range, changes the `alsoOn` backgrounds, or deletes the link to own the token.

### SB-0063 · 2026-11-08 · G1 proves every generated output and the foundation snapshot; hand reverts and deletions settle overrides
**Status:** accepted
**Context:** Review round: G1 compared only outputs that existed (a deleted `src/index.ts`, `docs/cli.md`, `known-commands.json` or `*.styles.ts` passed, as did an orphan `*.styles.ts`, a foundation file the generator does not make, and `tokens.<x>.css` or `brands.css` with no brand). Without `generated/foundation.snapshot.json` the generator could not tell hand edits from its output and silently dropped them; a hand revert to the generated value kept the old override (regenerate put the edit back), and a hand-deleted hand-added token came back.
**Decision:** (1) G1 fails on a missing output whose source is in the project (`src/index.ts` when `src/components` exists; `docs/cli.md` and `known-commands.json` when `harness/cli` exists; each `.scss`'s `.styles.ts`), on a `*.styles.ts` without its `.scss`, on a `spec/tokens/foundation/*.tokens.json` the generator does not make, on `generated/css/tokens.<x>.css` without `brands/<x>.brand.json`, on `brands.css` with no brands, and on a snapshot that is missing or differs from `generate(brand.config)`. (2) Without a snapshot, the generator records every value that differs from its output as an override and every unknown token as hand-added. (3) A file value equal to the generated value drops the token's override; a recorded token missing from its (existing) file drops its override. Both are reported as dropped.
**Why:** A rebuild check that skips missing outputs, or a generator that loses edits it cannot place, fails silently, which is the one failure mode the harness exists to prevent.
**Watch out:** Regenerating without a snapshot after changing brand.config records the old values as overrides; review `sketchbook tokens overrides list` and reset the ones you did not mean. Deleting a whole foundation file does not drop its overrides (the generator writes it back with them).

### SB-0062 · 2026-11-08 · Upgrades need both manifests; brand use validates first and clears overrides
**Status:** accepted
**Context:** `upgrade` classified files with the upstream manifest only, so an upstream could call `brand.config.json`, `package.json` or `.claude/**` harness-owned and overwrite them, and the CLI then ran the checks from the code it had just written; a git URL was cloned and applied without a look. `brand use` wrote brand.config.json before validating it, overwrote edits saved in no brand file, and carried foundation overrides into a brand whose `brand build` ignores them.
**Decision:** (1) A file is harness-owned only when both the project's and the upstream `harness/manifest.json` say so; one-sided claims are listed as "ownership differs — merge by hand" and not written. `.claude/settings*.json` is never written. A git URL needs `--yes` (a dry run is the report-only look and prints the resolved commit); `git clone -- <url>`, and `--from` may not start with `-`. Checks run after an upgrade only with `--yes`. (2) `brand use` validates the brand (schema, resolver, alias coverage: `validateBrand`) before writing, dry run included; without `--yes` it refuses when brand.config.json matches no `brands/*.brand.json` apart from name, or when overrides exist. Overrides belong to the active brand.config only, so `--yes` clears them (listed in the output); it refuses while a semantic token aliases a hand-added foundation token.
**Why:** Ownership is a promise to the team; one side of the upgrade must not be able to rewrite it. Clearing keeps tokens.css equal to what `brand build` makes for that brand.
**Watch out:** A legitimate widening of harness globs upstream takes two upgrades (the new manifest is written first, then both agree). Overrides a team wants on several brands must be put in each brand's config.

### SB-0061 · 2026-11-08 · The catalog source repo stays the source: init, prefix and catalog:build respect catalog.source
**Status:** accepted
**Context:** Any `init --start` set `catalog.source` to false, which silently switched off catalog freshness (G1) in Sketchbook itself; `prefix <new>` left the catalog on the old prefix and G1 only noted it; `catalog:build` (part of `npm run generate` and `check --fix`) crashed in a team repo after `--start blank` and would otherwise rebuild the shipped catalog from the team's remaining components, dropping what `add` restores.
**Decision:** `init --start` keeps `catalog.source: true` unless `--detach-catalog`, or `--yes` with a warning that says what was turned off. `prefix` rebuilds the catalog when source is true, and G1 treats a catalog prefix that differs from harness.config.json as an error there. `buildCatalog` (and so `catalog:build`) is a no-op unless `catalog.source` is true. `prefix` refuses a reserved word (aria, data, x, on, xml, xlink) or a word already used as `<word>-`, `--<word>-` or `<Word>Name` in its scope, since renaming back would rewrite those (docs/cli.md is generated and skipped).
**Why:** The catalog is either followed (source repo) or frozen (team repo); nothing should flip one into the other by side effect.
**Watch out:** A team repo created by copying Sketchbook must detach once (`--detach-catalog` or `--yes`); until then G1 asks for `catalog:build` after component edits.

### SB-0060 · 2026-11-08 · Catalog installs are verified, all or nothing, and carry token renames; removals that lose work need --yes
**Status:** accepted
**Context:** Install wrote each manifest path and blob as given (a `../` path or a kit path of `.` would write or delete outside the unit), wrote unit by unit (a failure left half an install), and copied units that still named semantic tokens renamed since (`tokens rename`), so `add button` broke after a rename. `remove` and `kits remove` deleted team-made and customized units without asking.
**Decision:** Every manifest path must stay under the project and inside its unit's folders, every hash must be 20 hex characters and match its blob, kit ids and paths must match `^[a-z0-9-]+$` and `^src/patterns/[a-z0-9-]+$`. Units are staged in memory (prefix rewrite, then the renames recorded in `spec/tokens/renames.json`, applied in order by `harness/lib/renames.mjs` with the `tokens rename` text rules), written together with the registry, then rebuilt; any failure restores every touched file and the generated outputs. `remove` refuses without `--yes` a component not in the catalog or customized (compared with what an install would write now) and only promises `sketchbook add` brings it back when true; `kits remove` does the same for an edited kit, then rebuilds and runs the component checks plus K1 and G1. In the source repo G1 also re-hashes every blob, compares index.json with a fresh build and flags units with no eligible component.
**Why:** The catalog is data that travels between repos (upgrades); it is checked like input, and a command that can only restore the catalog's version must not delete anything else silently.
**Watch out:** The rollback covers one `add` or `kits add`; `init --start` still removes and installs in steps (its removals are confirmed with `--yes`). Renames are re-applied to every install: a new token that reuses a renamed-away name is renamed too.

### SB-0059 · 2026-11-08 · Incident: catalog and brand commands could delete or overwrite the team's work
**Status:** incident
**Context:** The review round found data-loss paths: `sketchbook remove` deleted team-made and customized components with no confirmation and claimed `sketchbook add` would restore them; `kits remove` deleted edited kits; after `tokens rename`, installing from the catalog failed halfway; `brand use` overwrote unsaved brand.config.json edits; `upgrade` let an upstream reclassify team files and overwrite them; `catalog:build` in a team repo would rewrite the shipped catalog.
**Decision:** Fixed by SB-0060 (verified, atomic installs with renames; `--yes` for removals the catalog cannot undo), SB-0061 (catalog source handling) and SB-0062 (upgrade ownership, brand use). Each path has a harness test that fails on the old code (S22–S33).
**Why:** Commands that write files are the harness's hands; they must refuse rather than guess when work could be lost.
**Watch out:** New mutating commands follow the same rule: list what is at risk in `--dry-run`, refuse without `--yes`, and say honestly how to get it back.

### SB-0058 · 2026-11-08 · Every catalog preset applies: validation follows the brand links, text colors follow the contrast target
**Status:** accepted
**Context:** The harness promises that every foundation preset in the catalog can be applied from the CLI, but `tokens preset motion <id>` was refused for every motion preset except `tailwind-like` (its own help example `material-like` included), `tokens preset z-index named-layers` was refused, and `contrast wcag-aaa` applied with 42 T6 errors. The motion and z presets already declare roles (`duration.fast/normal/slow/loop`, `easing.standard/enter/exit/linear`; `base`, `dropdown`, `sticky`, `overlay`, `modal`, `toast`) and `brand-links.json` already re-points `motion.*` and `layer.*` to them on every generate; the refusal came from `validateBrand`, which looked for the semantic layer's current aliases (`{duration.200}`, `{easing.in}`, `{z.10}`) in the new foundation before the links moved them. Every other family keeps one shape across its presets (same type steps, space keys, weights, shadows), so it was never refused.
**Decision:** (1) `validateBrand` (used by `tokens set`, `preset`, `scratch`) applies the brand links to a copy of the semantic files with the new brand, then refuses only an alias still missing after that, or a link the new brand breaks (a preset lacking a role a link uses; a link that already failed before is not blamed on the change). A partial custom scale is still refused. (2) A new link kind `{ "from": "color", "ramp": "neutral", "part": "text", "step": { "light": 500, "dark": 400 }, "alsoOn": [...] }` picks, per mode, the ramp step nearest the preferred one whose contrast on every `alsoOn` background (alias or literal) meets the brand's text target. `color.muted-foreground` uses it on background, card, popover and muted; `color.destructive` and its foreground add `color.card` to `alsoOn`. Under AA nothing moves (default output byte-identical, golden test); under AAA they darken or lighten. (3) Test K18 applies every implemented preset of every family through `planPreset` + `runPlan` and requires T1–T7, G1 and F1 without errors; `semanticRoles` is the only family without a brand.config key (roles are chosen with `color.roles`).
**Why:** Roles in the catalog plus links are the existing contract between presets of different shapes and the semantic layer; validation now judges the outcome the generator will actually produce, instead of a stale snapshot, and contrast becomes a role the link enforces instead of a hand fix after every AAA switch.
**Watch out:** `color.muted-foreground` now follows brand.config: a value imported or edited by hand is re-pointed on generate (delete its link to own it). A new motion or z preset must define every role in `brand-links.json` or it is refused with the missing role. A brand that sets stricter fine targets than its preset (e.g. `targets.ui: 4.5`) can still fail T6, since borders are not linked.

### SB-0057 · 2026-11-08 · What the Sketchbook round leaves for later
**Status:** accepted
**Context:** The foundations studio, starters, catalog, kits, brands and the agent-friendly CLI landed. Some planned or researched options were not built, and saying so beats docs that imply they exist.
**Decision:** Not built this round, kept as described options: alternative component adapters (vanilla custom elements, Stencil) and test adapters (Web Test Runner) — `swap` covers tokens and design only; the Figma design adapter (SB-0008 stands); colour ramp methods other than OKLCH (`tailwind-11`, `radix-12`, `m3-tonal`, `contrast-targeted` are catalogued, not generated); Penpot themes per brand; copying local font files into the package; APCA as a gate (information only). The split of the reference's Tier 2 and Tier 3 components stays an owner decision.
**Why:** Each is useful but none blocks a team starting or editing its system; building them now would widen the surface faster than the checks and tests can cover it.
**Watch out:** Skills and docs must call these "not available yet"; the preset-docs guard and the CLI allowlist keep them from being presented as working commands or presets.

### SB-0055 · 2026-11-08 · Brand-sensitive layout found by the non-default proof
**Status:** accepted
**Context:** Running the specs under compact density, the 8px grid, sharp radius and the major-third scale (SB-0054) passed after the assertions followed tokens, but it showed three places where the layout itself, not a spec, depends on the brand.
**Decision:** (1) `sb-input-group` is a `min-height` shell and its addons pad with `space.stack.xs`, a spacing step: under `grid-8` the shell grows past `size.control.default` (42px against 32px), so its specs assert "at least the control height". (2) Under `radius.sharp` every "only the outer corners are rounded" assertion compares to the radius token and so holds trivially; the corner pattern is proven only by the default brand. (3) Breakpoint-driven specs (Empty padding at 768px, Breadcrumb gap at 640px) keep viewports far from both breakpoints presets. Author-set sizes (a story's 20px flex row, rem-sized skeletons, scroll-area heights) stay literal.
**Why:** The specs state what the CSS promises; where the CSS promises less under a brand, the spec says so instead of pinning a number, and the gap is written down.
**Watch out:** A team on `grid-8` or `grid-10` sees taller input groups than its control height; fixing it means giving the addon its own `space.control.padding-y.*` token (a contract change, not done here). A breakpoints preset with a breakpoint between 600 and 1024px would move the Empty and Breadcrumb viewports into the wrong side.

### SB-0054 · 2026-11-08 · Behavior specs read brand-dependent sizes from the tokens, proven under a non-default brand
**Status:** accepted
**Context:** SB-0019 and SB-0021 left the specs asserting the default brand's numbers (36px controls, 16px padding, 12px gaps), so a compact, 8px-grid or sharp install failed 56 of 701 specs on its own components.
**Decision:** `playwright/helpers/tokens.ts` gains `tokenPx` (a length token as a number, for boundingBox comparisons), `tokenNumber` (unitless tokens such as weights) and `tokenLineHeight` (a line-height token as laid out, given its font-size token). Every expectation that depends on density, the spacing grid, the type scale, radius or border width now names the component token the SCSS uses (`--sb-<component>-*`); literals stay for 0px, ARIA counts, story-authored sizes and viewport sizes. The proof is a scratch install with `sketchbook tokens preset density compact`, `spacing grid-8`, `radius sharp`, `typeScale major-third`, then `npm run check`, `build-storybook` and the full Playwright run, which passes 701 of 701 next to the default brand's 701.
**Why:** White-label means behavior specs must hold for any brand; the token is the one number the component and the spec share.
**Watch out:** The proof is run by hand (SB-0055 lists what it cannot cover); a new spec with a `'NNpx'` expectation silently re-couples the suite to the default brand, and no check catches it yet.

### SB-0053 · 2026-11-08 · The command allowlist is generated from the registry plus planned entries
**Status:** accepted
**Context:** SB-0038 kept `harness/cli/known-commands.json` by hand until the CLI registry existed; it now exists, while other builders still ship commands (tokens, brand, kits, upgrade, doctor, remove, list, audit-css, `init --start`) in parallel.
**Decision:** `harness/cli/known.mjs` generates `known-commands.json` from the registry (`name`, `summary`, optional `subcommands` and `starters` on a command module) merged with `harness/cli/planned-commands.json` (commands and starters the plan names but the registry lacks, marked `planned: true`). A registry command wins over its planned entry; subcommands are the union. `npm run build:cli-docs` (part of `npm run generate`) writes it and G1 rejects a stale copy.
**Why:** The guard then proves "built" for everything in the registry, and "planned" only for what is explicitly listed as such.
**Watch out:** Delete a planned entry when its command lands (the union keeps it harmless if forgotten, but `planned` then hides nothing). A command module without `subcommands` accepts any second word in docs.

### SB-0052 · 2026-11-08 · Bare sketchbook opens a menu over the same registry
**Status:** accepted
**Context:** Newcomers should not need to memorize commands (plan 2.6), and the menu must not become a second CLI that drifts.
**Decision:** `sketchbook` with no arguments, when stdin and stdout are terminals, opens a `node:readline` menu built from the registry: groups, then commands, then a prompt per argument and option (current values from `status` as hints; Enter keeps them). Read-only commands run at once; mutating commands with `--dry-run` show the dry run first and apply only on `y`; other mutating commands ask before running. Every run goes through `dispatch`, so the menu can do nothing the CLI can't. Without a TTY, or with `--json`, bare `sketchbook` prints help.
**Why:** One registry feeds help, docs, the allowlist and the menu; agents and CI never hit a prompt.
**Watch out:** Free-text answers are split on spaces for variadic arguments; quoting is not parsed. The menu has no command-specific pickers (presets, starters) beyond each argument's description.

### SB-0051 · 2026-11-08 · Penpot gets typography composites, foundations boards and a scripted read-back
**Status:** accepted
**Context:** The token push skipped nothing composite except letter spacing, but the spec has no typography composites, Penpot had no foundations boards, and `sync --verify` was a manual procedure with a hand-written `penpot.verify.json`.
**Decision:** (1) The push adds a `semantic/typography` set: one Penpot `typography` token `text-style.<role>` per semantic `font.size.<role>`, referencing the role's family, size, weight and (number) line-height tokens; an absolute line height becomes a ratio and em letter spacing becomes px for that size. DTCG `typography` tokens, if a team adds them, map too. Shadows stay as before (spread clamped, SB-0010). (2) `sketchbook sync foundations [pages]` writes `foundations.js`, building `[sb] Foundations · Color | Typography | Spacing | Radius | Elevation` from the same payload, every sample bound to its token, replacing earlier `[sb] Foundations*` boards; plus `cleanup-legacy.js` (delete `[ds] ` shapes on every page). (3) `sketchbook sync verify` (or `sync --verify`) writes the read-only `verify.js`; `sync verify --ingest <file>` compares its JSON per mode with the spec and writes `penpot.verify.json` (`{mismatches:[{token, mode, penpot, spec}]}`), which D1 already fails on.
**Why:** One payload feeds tokens, boards and the comparison, so the design file cannot drift unnoticed; a scripted read-back replaces a hand-written verdict.
**Watch out:** Penpot themes apply to the whole file, so bound swatches show the active Mode only; each semantic swatch also carries static spec chips per mode for comparison. Composites (shadow, typography) are not compared on ingest. Letter-spacing primitives stay in the repo (em). None of the scripts has run against a live file yet: the first run may need API fixes.

### SB-0050 · 2026-11-08 · The font source generates fonts.css, separate from tokens.css
**Status:** accepted
**Context:** `typography.family` names a font but nothing loaded it; teams bring Google Fonts, a hosted stylesheet or self-hosted files.
**Decision:** `typography.source` (`kind: google | url | local | none`, plus `family`, `weights`, `display`, `url`, `path` or `files[]`, and `mono`) generates `generated/css/fonts.css` in the token build for any token adapter: google is one `@import` of the css2 URL with the weights in use (`source.weights`, else the generated `font.weight` scale) and `display=swap`; url is `@import url(...)`; local is one `@font-face` per listed file (paths used as given, not copied; one `path` is treated as a variable font over the weight range); none (the default) is a comment-only file. Storybook imports it before `tokens.css`; the package exports `./fonts.css`. G1 keeps it fresh.
**Why:** Loading belongs in its own file so `tokens.css` stays byte-identical for the default config and a consumer can self-host instead of importing ours.
**Watch out:** Google returns an error for weights a family lacks: set `source.weights` then. Copying local files into `generated/fonts/` is not done; the paths must resolve where the CSS is served.

### SB-0049 · 2026-11-08 · Incident: check --json output was cut at 64 KB on a pipe
**Status:** incident
**Context:** With two brands, `sketchbook check --json` printed invalid JSON: the report grew past 64 KB and both `harness/checks/run.mjs` and `harness/cli.mjs` called `process.exit()` right after writing it, which drops what is still buffered for a pipe.
**Decision:** Both set `process.exitCode` and let Node exit on its own, so stdout flushes. Tests that read CLI output spawn with a large `maxBuffer`.
**Why:** Agents and CI read the envelope; a truncated envelope looks like a crash of the command, not of its output.
**Watch out:** Never `process.exit()` after a large write; anything that keeps the event loop alive (a timer, an open server) now delays the exit instead of being cut.

### SB-0048 · 2026-11-08 · Upgrades replace harness-owned files only
**Status:** accepted
**Context:** Teams edit their copy (spec, components, docs) and still want newer checks, skills and catalog from upstream; copying a whole newer checkout over theirs would erase their work.
**Decision:** `harness/manifest.json` lists harness-owned globs (`harness/**`, `.claude/{skills,agents,commands,rules,hooks}/**`, `.githooks/**`, `scripts/**`, `docs/cli.md`), team-owned ones (`spec/**`, `src/**`, `brands/**`, `brand.config.json`, `harness.config.json`, `playwright/tests/**`, `docs/**`) and shared ones (`package.json`, configs, `.storybook/**`, playwright helpers, README, CLAUDE.md). An exact harness path beats a team glob, a team glob beats a harness glob. `sketchbook upgrade --from <folder|git-url> [--dry-run]` (a URL is cloned with depth 1 into a temp folder) writes added and changed harness-owned files, lists team-owned and shared files that differ (never writes them), lists harness files gone upstream (kept, not deleted), records `harnessVersion` from the source manifest in harness.config.json and runs the checks. `sketchbook doctor` reports the starter, versions, installed vs catalog vs customized components, kits, brands, overrides, design sync and failing checks, read-only.
**Why:** The research rule (dry run first, keep user edits apart from what upstream owns, a doctor pass after every change) with git as the undo; deleting files we no longer ship could take a team's own skill with them.
**Watch out:** Shared files (package.json, lockfile) need a hand merge and `npm install`; upgrade says so. A team edit inside a harness-owned file (a check, a skill) is overwritten: such changes belong in team-owned files or upstream.

### SB-0047 · 2026-11-08 · Several brands share one semantic interface; one brand stays the default
**Status:** accepted
**Context:** Some teams theme several products from one system; most have one brand, and their tokens.css must not change because brands exist as a feature.
**Decision:** A brand is `brands/<name>.brand.json` with the brand.config.json schema. `sketchbook brand add <name> [--from current|<brand>]`, `brand list`, `brand use <name>` (copies it into brand.config.json, regenerates and checks) and `brand build`, which writes `generated/css/tokens.<name>.css` (standalone, same variables and semantic links as tokens.css) and `generated/css/brands.css` (every brand under `[data-brand="<name>"]`, specificity above the default `:root`). Each brand's foundation comes from the generator without the repo's foundation overrides (overrides belong to the active brand.config.json); the team's semantic files and links are shared. T6 checks every declared pair for every brand with that brand's contrast standard; G1 keeps the brand files fresh; `npm run generate` and component installs rebuild them. Storybook shows a Brand toolbar only when brands exist. Without `brands/`, nothing is written (tokens.css byte-identical, test S14).
**Why:** One interface means components never know which brand they are in; scoped and standalone files cover both one-page multi-brand demos and per-product builds.
**Watch out:** A brand with different modes than the semantic files falls back to the role's template for the missing mode. Penpot themes per brand are not built yet (deferred).

### SB-0046 · 2026-11-08 · Starters are data; init --start makes the project match one
**Status:** accepted
**Context:** Eight ways to start (SB-0039) need one deterministic command, re-runnable, that never destroys a team's work silently.
**Decision:** `harness/starters/<id>.json` = `{ id, title, for, foundations (brand.config patch or null), components ('all' | 'none' | [names]), kits ('all' | 'none' | [ids]), next[] }`. `sketchbook init --start <id> [--components a,b] [--from <file>] [--yes]` removes kits and catalog components the starter does not include, installs the rest from the catalog (dependencies and a kit's components first), merges the foundations patch, records `starter` and sets `catalog.source: false` in harness.config.json, rebuilds and checks. Removing anything needs `--yes` (dry run shows the plan); components the team made (not in the catalog) are never removed. `import`, `from-design-file` and `from-codebase` keep the library and kits and add their step: `tokens import` when that command exists (else its next command), the read-only Penpot extract steps (design-penpot skill), and `sketchbook audit-css <path|glob>`, which clusters a product's colors by OKLab distance (< 0.03 joins, most used first), font sizes, spacing (base grid 8/4/2 fitting 80% of values), radii and shadows into `generated/import/codebase.proposal.json` (same input, same bytes). The brand flags of `init` work as before and with `--start`.
**Why:** Data starters are easy to add and test; refusing to delete without `--yes` keeps the command safe to run twice; proposals keep import starters from overwriting a team's decisions.
**Watch out:** `blank` leaves Storybook with Foundations pages only; behavior specs of removed components go with them. The audit reads literal values only (no computed styles, no CSS-in-JS).

### SB-0045 · 2026-11-08 · The reference components are a content-addressed catalog
**Status:** accepted
**Context:** `add` only scaffolded empty contracts, so a team that started small could not get a reference component back, and nothing could take one out cleanly.
**Decision:** `npm run catalog:build` writes `harness/catalog/<name>/manifest.json` for every beta or stable component (contract files, code without generated `.styles.ts`, behavior specs, parity and a11y audits named `<name>-YYYY-MM-DD`) with `dependsOn` from the contract plus `uses` (other components its stories and specs render, e.g. card uses button), and each file's bytes under `files/<sha256 prefix>`; kits in `harness/kits/index.json` get the same under `harness/catalog/kits/<id>/`. Blobs have no extension, so lint, typecheck, Storybook and the prefix codemod never see them. `sketchbook add <name>` installs a missing component and what it needs (rewriting the prefix when the project's differs), sets the registry from the manifest, rebuilds and runs C1–C3, P1, R1, T2, T4; `--blank` keeps the scaffold. `sketchbook remove <name>` refuses while an installed component or kit needs it, naming them; otherwise deletes the files, sets the registry to planned and rebuilds. `sketchbook list [--installed|--available]` and `kits list|add|remove` read the same data. G1 compares the catalog with the repo only where `harness.config.json` has `catalog.source: true` (the repo it is built from); after `init --start` components are the team's, and doctor reports which ones they customized. K1 accepts an index entry that is not installed while the catalog holds it.
**Why:** Content-addressed blobs make freshness a hash comparison and keep shipped copies out of every tool's way; `uses` matters because contracts declare only code dependencies, while stories and specs fail without the components they render.
**Watch out:** Rebuild the catalog after changing a component in the source repo (G1 says so). A component's decision records stay in this log after removal (history, not files of the unit).

### SB-0044 · 2026-11-08 · Renames rewrite every named use; removals and imports never break the interface
**Status:** accepted
**Context:** Renaming a semantic token by hand broke stories, specs and `.storybook` silently, and nothing stopped a removal of a token components still used.
**Decision:** `sketchbook tokens rename <old> <new>` rewrites the semantic files (node and every alias), `brand-links.json` (keys and `alsoOn`), contracts (component token values and contrast pairs), `spec/tokens/contrast.json`, and CSS variables plus exact quoted token paths in stories, specs, patterns (`src/patterns/**`, CSS included) and `.storybook`; then rebuilds and runs the token checks. It does not touch `harness/templates/semantic/*` or prose in docs. `tokens remove` refuses while anything depends on the token (aliases, links, contracts, contrast pairs, files) and prints that impact. `tokens scratch` rewrites only `brand.config.json` (answered foundations only) and keeps every semantic file, so the interface survives.
**Why:** A rename is an interface change; doing it in one deterministic step, verified by T7, is the only way it stays safe.
**Watch out:** Templates keep the shipped names, so a fresh install from templates uses the old name until the team syncs templates. Variable names built at runtime (template strings) cannot be rewritten or checked.

### SB-0043 · 2026-11-08 · Token imports are deterministic proposals mapped by name, color distance and size clustering
**Status:** accepted
**Context:** Teams bring tokens as DTCG / Tokens Studio files, Penpot exports or CSS custom properties, named in their own words.
**Decision:** `sketchbook tokens import <file> --from dtcg|penpot|css` normalizes tokens to `{path, type, value, mode?}` (Tokens Studio legacy `value`/`type`, `$themes` decide modes; Penpot import folders or files; CSS `:root` vs `.dark` / `[data-theme=dark]`) and writes `generated/import/<name>.proposal.json` with `mapping[{from, to, confidence, reason, apply}]` and `unmapped[]`. Heuristics: exact path first; color ramps (`name.<step>`) become the brand (by name, or because the imported primary is one of its steps within OKLab distance 0.02), the neutral (by name or chroma < 0.03), the danger accent or another accent; semantic colors match by role words folded through synonyms (bg/background, fg/text/on-x/foreground, brand/primary, danger/error/destructive, subtle/muted, focus/ring, surface/card…); radius base from lg/md/default or the median; spacing grid from the largest base dividing at least 80% of the values; a custom type scale only from 8+ sizes. Component token sets are skipped. `import apply` applies entries with `apply: true` and confidence >= 0.6, writes brand-linked tokens only through the foundation, never deletes a token, then rebuilds and checks.
**Why:** A proposal the person (or the token-mapper agent) reviews keeps every component working; deterministic heuristics make the proposal reproducible.
**Watch out:** Translucent imported colors are kept but skipped by T6; low-confidence entries (accents, neutral tint, type scale) need a human yes.

### SB-0042 · 2026-11-08 · sketchbook tokens is one registry command with subcommands and one mutation pipeline
**Status:** accepted
**Context:** Eleven token operations (set, preset, presets, diff, impact, add, remove, rename, import, scratch, overrides) needed the CLI registry conventions without eleven top-level commands.
**Decision:** One registry module (`harness/cli/commands/tokens.mjs`) declares `subcommands[]` (help and `docs/cli.md` list them) and `cssVarArgs` (an argument like `--sb-color-border` stays a positional). Each mutating subcommand is a plan run by one pipeline: `--dry-run` applies it to a temporary copy to show the real CSS diff; otherwise write, regenerate (foundation + links), build, write `spec/tokens/interface.json`, run T1–T7, G1 and F1, print the per-mode CSS diff and the components affected, and propose an SB record under Theme unless `--no-record`. `tokens set` validates against the schema, the catalog and the semantic aliases (a partial custom scale is refused); a `.preset` key replaces its sibling fine overrides. The shared `proposeDecision` moved to `harness/lib/decisions.mjs`.
**Why:** Introspect before mutate and verify outputs, the same way for every token change.
**Watch out:** Dry runs copy `spec/` and the generated token outputs, so they cost about a second.

### SB-0041 · 2026-11-08 · F1: foundations follow their declared standard, as warnings
**Status:** accepted
**Context:** Presets can produce values that break common practice (a perfect-fourth scale gives a 10px xs used by control text) without failing any check.
**Decision:** Check F1 warns (never fails) when a spacing value is off the declared grid (multiples of the base or its half step, which the presets declare), the type scale is not monotonic, a semantic `font.size.body|control|caption|label*` token resolves below 12px, `font.line-height.body` is below 1.5, a component's SCSS animates without reduced-motion handling (the media query or the `respect-reduced-motion` mixin), or contrast targets are weaker than WCAG AA. Each warning names the fix.
**Why:** Teams may step off a standard on purpose; the warning makes it a visible, recorded choice instead of an accident.
**Watch out:** The engine's golden test is also called F1 in harness/test; the check id lives in a separate namespace (harness/checks/run.mjs).

### SB-0040 · 2026-11-08 · The semantic interface is computed and guarded by T7
**Status:** accepted
**Context:** Contracts, brand links, contrast pairs, stories, specs, `.storybook` and patterns depend on semantic tokens; a rename or deletion broke them silently.
**Decision:** `npm run generate` writes `spec/tokens/interface.json`: every semantic token those users reference (directly, through CSS variables, or through semantic aliases), whether it lives in base or in every mode, and who uses it (by kind). G1 keeps it fresh. Check T7 fails when an interface token is missing where it was recorded, a used token exists nowhere, a brand link's source or target is missing (G1 only warns), or a `var(--<prefix>-…)` or quoted `'--<prefix>-…'` in stories, specs, `.storybook` or `src/patterns` names no token (variables the file declares itself are local).
**Why:** Closes the silent break on rename: every reference outside component CSS is now checked.
**Watch out:** Editing a story that starts using a new token needs `npm run generate` (G1 says so). Test fixtures copy `.storybook`.

### SB-0039 · 2026-11-08 · Onboarding recommends a starter from what the team already has
**Status:** accepted
**Context:** Onboarding assumed everyone starts from the default library and asked six brand questions. Teams arrive with nothing, with tokens, with a Penpot file or with a product, and want everything from a blank page to a full library with templates.
**Decision:** The `onboarding` skill (and `/start`) asks who the person is and where they start, recommends one of eight starters (`blank`, `foundations`, `library`, `library+kits`, `pick`, `import`, `from-design-file`, `from-codebase`) with the reason, runs `sketchbook init --start <starter>` after a dry run, and hands off to the `foundations` skill (guided) or `sketchbook add`. Existing assets win: a team with tokens, a design file or a product is recommended the matching import starter; someone new with nothing is recommended `library`. Template kits get their own `kits` skill and `/kits`.
**Why:** The harness is the first draft of a team's system, not ours; learning their existing decisions beats replacing them, and a newcomer learns fastest by changing foundations on real components.
**Watch out:** The starters and kits commands are built in parallel; the skill tells the agent to confirm options with `sketchbook help <cmd>` until they land.

### SB-0038 · 2026-11-08 · The Claude layer may only name known CLI commands
**Status:** accepted
**Context:** Skills and commands describe CLI commands that are being built in parallel; prose can drift from the CLI or invent commands that never existed, and a skill without valid frontmatter silently fails to load.
**Decision:** `harness/cli/known-commands.json` lists every `sketchbook` command and subcommand (and every `--start` starter) the plan names. A harness test fails when any file in `.claude/` names a `sketchbook …` or `node harness/cli.mjs …` command outside that list, or when a skill or agent lacks `name` (matching its folder or file) and `description`, or a command lacks `description`.
**Why:** Docs that can't invent commands keep agents from running commands that do not exist; the test proves it can reject an invented command.
**Watch out:** The list is hand-kept until the CLI registry (`harness/cli/commands/*.mjs`) exists; then generate it from the registry. Planned commands are marked `planned`, so the guard proves "planned", not "built".

### SB-0037 · 2026-11-08 · Roasts and imports are proposals made in a fresh context
**Status:** accepted
**Context:** A critique written by the same agent that just helped choose the foundations tends to confirm them, and an import mapping applied straight away can quietly drop interface tokens components rely on.
**Decision:** `roast` mode spawns the `foundations-critic` agent with no conversation history; it is read-only on tokens and config and writes ranked findings with evidence to `docs/foundations-reviews/<date>.md`. `import` mode runs `sketchbook tokens import` (a proposal under `generated/import/`) and the `token-mapper` agent, which writes only a mapping file there; nothing is applied until the person approves `sketchbook tokens import apply`.
**Why:** An unanchored read finds what the author can't see; a reviewed proposal keeps every component working through an import.
**Watch out:** The critic's findings are opinions with evidence, not check failures; a finding the team rejects is recorded with its reason in a decision record.

### SB-0036 · 2026-11-08 · One Foundations studio replaces token-ramps; overrides are kept, not lost
**Status:** accepted
**Context:** Only color had a skill (`token-ramps`), and it said a hand edit to a foundation file would be lost on the next brand change, while the generator actually keeps such edits as flagged overrides. Every other foundation could only be changed by hand.
**Decision:** The `foundations` skill covers every foundation (one reference each: color, typography, spacing and grid, radius, elevation, motion, density, layout grid, icons, z-index, contrast, semantic naming) in six modes (guided, preset, expert, import, scratch, roast). Changes go through `brand.config.json` or `sketchbook tokens` (rule `tokens-through-the-harness`); every session ends with `sketchbook tokens diff` and `impact`, the Storybook `Foundations/<Page>`, a proposed decision record and an offer to sync Penpot. The color method moved to `references/color.md` and says the truth: hand edits survive as overrides (check exits 2) until moved into brand.config or reset.
**Why:** Teams must be able to redo any foundation from the harness, with the standards and their trade-offs at hand; a skill that contradicts the code teaches the wrong fix.
**Watch out:** Preset ids in the references come from the research draft; the catalog (`sketchbook tokens presets`) is authoritative if ids are renamed.

### SB-0034 · 2026-11-08 · Foundations contrast is recomputed in the page and cross-checked in node
**Status:** accepted
**Context:** The Color page shows the ratio of every pair in `spec/tokens/contrast.json` per mode. The harness color math (`harness/lib/color.mjs`) is node ESM and not part of the browser bundle.
**Decision:** The page carries a small browser-safe port of the WCAG 2.x ratio (6-digit hex only) and shows ratio, minimum per kind (text 4.5:1, large text and UI 3:1) and a Pass/Fail word. A behavior spec recomputes every pair with the harness code and requires the page to match to six decimals and to agree on the verdict.
**Why:** The page must follow token edits live without a build step, and the spec keeps the two implementations from drifting. Check T6 stays the gate; the page only explains it.
**Watch out:** Colors with alpha (8-digit hex) show "n/a"; if semantic colors gain alpha, both the port and T6 need compositing.

### SB-0033 · 2026-11-08 · Storybook Foundations pages read the token files, not a list
**Status:** accepted
**Context:** Foundations docs written by hand go stale as soon as a preset or a `tokens set` changes a value, and other builders are adding tokens (success, warning, info) in parallel.
**Decision:** `src/stories/foundations/` renders twelve pages (`Foundations/<Page>`) from the DTCG files through Vite `import.meta.glob` (foundation, semantic per mode, generated component tokens, contrast pairs, prefix). A token belongs to the page whose prefix in `families.ts` matches the longest leading part of its path; tables list every token with its CSS variable, alias, resolved value and one-step users. Samples use the values from the JSON, the page chrome uses semantic tokens. Specs require each page to list exactly the tokens the harness loader finds for its family and to pass axe in light and dark.
**Why:** One source: an edit, a new step or a new token file shows up on the page with no story change, and globs tolerate a missing file. Membership by prefix keeps new tokens under known families automatic.
**Watch out:** A token under a brand-new top-level family (not in any page's prefixes) is on no page; add the prefix to `families.ts`. Samples follow the JSON immediately, but components only follow after `npm run tokens:build` regenerates tokens.css.

### SB-0032 · 2026-11-08 · Pattern specs load the color mode before render and read headings in reading order
**Status:** accepted
**Context:** The first run of the pattern specs failed axe color contrast in dark mode on tabs, toggles, badges and inputs. The specs had switched `data-theme` after the story rendered, as the Card spec does, and axe measured colors while the components' color transitions were still running. Separately, the order of headings from Chromium's full accessibility tree is not document order, so an h2 could be reported before the h1.
**Decision:** `playwright/helpers/patterns.ts` opens a story with the toolbar global (`&globals=theme:dark`), so the Storybook decorator sets the mode before the first render; it then waits for every element's `updateComplete`. Headings are collected by walking the flattened tree (shadow roots and slots) in the page, skipping `display: none` and `visibility: hidden`; landmarks still come from the accessibility tree, where order does not matter.
**Why:** It tests what a person sees when the page opens in that mode, without timing waits, and the outline check matches reading order.
**Watch out:** Component specs that flip `data-theme` after render and then run axe would hit the same transition race; none do today (Card only compares token colors).

### SB-0031 · 2026-11-08 · Check K1 keeps patterns on the system; W1 and P1 scan patterns too
**Status:** accepted
**Context:** The plan asks that kits use only `sb-*` components and semantic tokens, checked deterministically. T4 and T5 read component SCSS only; W1 and P1 read `.ts`/`.scss` under `src`, so pattern CSS, `pattern.json` and READMEs were unchecked.
**Decision:** New check K1: every `<sb-*>` tag in a kit's stories is a contract tag or element; `pattern.json` has `name`, `summary`, `components`, `landmarks`, `a11y`, `states`, lists exactly the tags the stories use and one state per story export; stories have no inline `style=` or `<style>`; kit CSS references only semantic tokens (a component or foundation token is an error), redefines no `--sb-*` token, and has no color, length, time or z-index literal (the T5 rules, now shared from `harness/lib/css.mjs`; `sketchbook-allow-literal` turns one into a warning); `harness/kits/index.json` lists each kit with the same title and summary and the component folders it uses. W1 also scans `src/patterns/**/*.{css,json,md}`; P1 also scans `.css`.
**Why:** A kit that reaches for a component token or a hex value breaks on the next rebrand without any test noticing; a stale `pattern.json` or index would mislead the `kits add` command that reads them.
**Watch out:** Layout measures with no token (column widths, page heights) use `ch`, `%` and `vh`, which the literal rules do not match; keep them to layout, never to spacing or type. K1 reads tags from stories only, so markup built outside the story file is not seen.

### SB-0030 · 2026-11-08 · Template kits are patterns in src/patterns, one stylesheet each
**Status:** accepted
**Context:** Phase 2.5 adds template kits for the `library+kits` starter: page patterns composed of the 35 components. The research picked eight (sign-in/sign-up, settings, data table, dashboard, profile, docs article, onboarding with empty states, form-states gallery).
**Decision:** Each kit is a folder `src/patterns/<kit>/` with `<Kit>.stories.ts` (title `Patterns/<Kit>`, full-screen layout, one story per state), `<kit>.css` imported by the story, every class named after the kit (`.sign-in`, `.sign-in__form`), `pattern.json` (contract-light) and `README.md`. Pages use plain landmarks and headings (`main`, `header`, `nav`, `form`, `section`, h1-h3); a heading inside a card or empty-state title is a real `h1`/`h2` reset to inherit the title's type. `harness/kits/index.json` is the catalog for a later `sketchbook kits add`; it lists component folder names, not tags, so `sketchbook prefix` does not have to rewrite it. Behavior and axe specs live in `playwright/tests/patterns/<kit>.behavior.spec.ts`.
**Why:** One stylesheet per kit (rather than inline styles) is what a team copies into its app, and it is what K1 can read with the same parser as component CSS. Kits add no components and no tokens, so they cannot drift from the system.
**Watch out:** No Penpot boards for kits yet (the plan lists them; deferred). Kits that need a control the system lacks (a dialog, a sidebar) are out of scope until that component exists.

### SB-0029 · 2026-11-08 · Contrast targets follow WCAG 2.2; APCA stays informational
**Status:** accepted
**Context:** brand.config named `WCAG21-AA` / `WCAG21-AAA` and T6 kept its own table of ratios. The contrast numbers are unchanged in WCAG 2.2, and APCA is a candidate for a future standard, not a requirement.
**Decision:** The contrast family in the catalog has `wcag-aa` (default) and `wcag-aaa`, with `WCAG21-AA` and `WCAG21-AAA` kept as aliases, so existing configs work unchanged. T6 and the role-color links read the targets from the resolver (`contrast.targets` can tighten them). APCA Lc values are catalogued and shown in T6 info when `contrast.apca` is true; they never fail a check.
**Why:** One source for the targets, named after the current standard, and no silent change for existing installs.
**Watch out:** AAA is hard to meet with saturated brand colors; the links move role colors to a passing step where one exists, otherwise T6 fails with the nearest passing step.

### SB-0028 · 2026-11-08 · The CLI is a registry of commands with a JSON envelope
**Status:** accepted
**Context:** `harness/cli.mjs` was one if/else chain: no machine-readable output, no dry runs, help only in a header comment, and nothing to introspect the project or the presets.
**Decision:** Each command is a module in `harness/cli/commands/` exporting name, group, summary, args, options, examples, mutates, dryRun and run; `harness/cli.mjs` only dispatches (node:util parseArgs, unknown options rejected). Every command takes `--json` and prints `{ok, command, changed, warnings, errors[{file, msg, fix}], next, data?}`; exit 0 ok, 1 failed, 2 ok with flags. New read-only `status` and `presets [family]`; `--dry-run` on add, init, prefix, swap and sync; `sketchbook help [command]` and `docs/cli.md` come from the registry (`npm run build:cli-docs`, part of `npm run generate`; G1 keeps it fresh). Human output of the existing commands is unchanged, except errors also print their fix.
**Why:** Agents and CI need one parseable shape and a way to look before they change anything; generated docs cannot drift from the CLI. Conventions adapted from CLI-Anything (Apache-2.0), no code used.
**Watch out:** `add` moved to `harness/commands/add.mjs` (still re-exported by `harness/cli.mjs`). `sketchbook check --json` wraps the check report in `data`; `npm run check:json` still prints the bare report. The interactive mode and the `tokens` group come later.

### SB-0027 · 2026-11-08 · Success, warning and info are semantic roles in every mode
**Status:** accepted
**Context:** The semantic layer had only destructive as a status color, so accents such as success or warning had nowhere to go, and components or patterns needing them would have hard-coded ramps.
**Decision:** `color.success`, `color.warning`, `color.info` and their `-foreground` tokens exist in light and dark (and the templates), linked in brand-links.json to roles from the semanticRoles catalog. A role takes the accent named in `color.roles`, else the accent with the catalog's default name (danger, green, amber, blue), else the catalog seed color, whose ramp is generated. Each `-foreground on role` pair is in `spec/tokens/contrast.json` and passes AA. Accents may not take a semantic color name (a path is a token or a group); the generator says so. This is the one planned change to the default output: tokens.css gains the green, amber and blue ramps and the six role variables per mode; nothing else moves (golden test updated in the same commit).
**Why:** Status colors are part of almost every product; giving them roles with contrast guarantees keeps components and kits off raw ramps.
**Watch out:** Warning on its own solid uses dark text by design. The role solids are not required to reach 4.5:1 on the page background, so use them as fills or icons with text, not as text color, unless a contract pair proves it.

### SB-0026 · 2026-11-08 · Foundation = generator(brand.config) + overrides, and G1 proves it
**Status:** accepted
**Context:** Hand-added foundation tokens were erased on the next `tokens:generate`, overrides could only be added, and nothing noticed when brand.config.json changed without regenerating.
**Decision:** The generator keeps tokens added by hand and records them in `spec/tokens/overrides.json` (`added: true`) next to edited values; overrides of tokens the generator no longer makes are dropped and reported, and ones that match the generated value again are settled. `harness/generators/overrides.mjs` gives `listOverrides`, `resetOverride(path)` and `resetAll()`. `tokens:generate` prints the overrides it keeps. G1 rebuilds the foundation from brand.config.json plus overrides.json and rejects any foundation file that differs, and rejects linked semantic tokens that are stale.
**Why:** Outputs must be reproducible from their sources; a hand edit is legitimate only once it is recorded. G1 now catches a config change that was never regenerated.
**Watch out:** A hand edit to a foundation file fails G1 until `npm run tokens:generate` records it (the fix says so). A hand-added token inside a group with a different `$type` keeps its own `$type`.

### SB-0025 · 2026-11-08 · Semantic links are declared in brand-links.json and applied on every tokens:generate
**Status:** accepted
**Context:** Re-pointing semantic tokens at the brand was hard-coded (primary, destructive, control heights), ran only on `init`, and skipped missing tokens silently. Light and dark were told apart by `modes[0]` in one place and the name `light` in another.
**Decision:** `spec/tokens/brand-links.json` (template in `harness/templates/`) lists each semantic token that follows brand.config and its rule: `{from: "color", role, part}` for role colors, `{from: density|radius|motion|elevation|icons|z, role}` for the rest. `harness/generators/links.mjs` applies it on every `tokens:generate` (so `init` gets it too). A link whose semantic token or foundation target is missing is reported by the generator and as a G1 warning. Modes are `"light"`, `"dark"` or `{name, role}`; the role (light or dark, default: dark only for a mode named dark) picks ramp steps and the `prefers-color-scheme` block. A mode without a template starts from its role's template. Role colors move to the nearest ramp step whose readable foreground meets the text target.
**Why:** One declarative place for "what follows the brand"; teams unlink a token by deleting its entry instead of fighting a script. Every regenerate leaves the semantic layer consistent with the config.
**Watch out:** A linked token edited by hand is overwritten on the next regenerate (G1 flags it as stale first); delete its link to own it. `semantic-brand.mjs` and its exported `applyBrandToSemantic` are gone.

### SB-0024 · 2026-11-08 · Foundations come from a standards catalog; brand.config v2 picks presets
**Status:** accepted
**Context:** Most foundations were tables inside `foundation.mjs` (mono font, weights, line heights, letter spacing, shadows, motion, z, opacity, borders, sizes), `baseSize` was ignored under the default scale, radius had three fixed styles and accents other than danger did nothing.
**Decision:** `harness/standards/<family>.json` holds 19 preset families (spacing, typeScale, lineHeight, letterSpacing, weights, rampMethods, neutrals, semanticRoles, contrast, radius, elevation, motion, density, layoutGrid, breakpoints, iconSizes, zIndex, opacity, borderWidth); each preset has id, label, values, description in our words, source URL and `verified`. `harness/standards/resolve.mjs` turns brand.config into concrete values: every foundation key is optional and accepts a preset id, `{preset}`, `{custom}` and fine overrides merged over the preset. brand.config v2 adds `typography.mono/lineHeights/letterSpacing/weights/source`, `color.roles`, radius `base`/custom px, `elevation`, `motion`, `density` objects, `contrast.preset`, `grid`, `breakpoints`, `icons`, `z`, `opacity`, `border`. Only the OKLCH ramp method is implemented; the others are catalogued as future. The v1 config keeps working and the default config produces byte-identical outputs (golden test `harness/test/golden/tokens.default.css`).
**Why:** Teams pick known standards instead of editing generator code, and the harness can name where each value came from. Defaults reproduce the shipped system, so nothing moves until a team chooses.
**Watch out:** Spacing keys are multipliers of the base (space.4 = 4 x base), so an 8 px unit doubles every distance. Presets marked `verified: false` are our own or approximations; their source is a pointer, not a copy. `typography.source` is recorded only; fonts.css comes later.

### SB-0023 · 2026-11-08 · The project is Sketchbook
**Status:** accepted
**Context:** The harness was called ds-portable with the `ds` prefix. The owner named it Sketchbook: the first draft of a design system, made to be edited or redone.
**Decision:** Package and CLI `sketchbook`; element and CSS prefix `sb` (`sb-button`, `--sb-color-primary`, `SbButton`); decision ids SB-NNNN (renumbered from DS-NNNN, ids only); browser global `Sketchbook`; env `SKETCHBOOK_PORT` and `SKETCHBOOK_FORBIDDEN_TERMS`; local list `.sketchbook-forbidden-terms`; literal marker `sketchbook-allow-literal`; Penpot shapes `[sb]`. Earlier entries keep their wording.
**Why:** One name everywhere. The CLI is not `sb` because that is an old Storybook command name; the marker no longer starts with the prefix, so a later `sketchbook prefix` rename cannot break it.
**Watch out:** The Penpot file still holds `[ds]` shapes until the next sync deletes them; consumers of the old bundle global `dsPortable` must switch to `Sketchbook`.

### SB-0022 · 2026-11-08 · Stable needs an a11y verdict and a person; an unavailable design tool is skipped
**Status:** accepted
**Context:** The spec makes accessibility part of done and puts a person before stable, but R1 only asked for a parity audit and a synced design file. `adapters.design.available: false` was written by init and then ignored by sync and D1.
**Decision:** R1 moves a component to stable only when its latest `docs/a11y-audits/<name>-<date>.md` says `Verdict: ready` and carries an `Approved-by:` line. `ds sync` refuses to run, and D1 reports nothing, while the design adapter is unavailable or not Penpot.
**Why:** The gate can now reject what the principle promises. A team without a working design tool keeps every other command.
**Watch out:** No component is stable yet, so the stable gate is untested on real components; the first promotion should be watched.

### SB-0021 · 2026-11-08 · Density and the smallest radius follow brand.config
**Status:** accepted
**Context:** The alignment review found `density` had no effect after install: control heights were fixed in the semantic layer. The checkbox corner aliased the 4px spacing step, so it ignored `radius.style`.
**Decision:** `ds init` re-points `size.control.sm/default/lg` to the density's heights, like it re-points primary. The foundation gets `radius.xs` (preset minus 6px), and the semantic token is renamed `radius.xsmall` (path collision with the foundation `radius.xs`, see SB-0014).
**Why:** Every brand.config input must change the output; a setting that does nothing breaks the beginner's trust in the config.
**Watch out:** Behavior specs still assert the comfortable control heights (36px and so on); a compact or spacious install needs those size assertions read from tokens, as radius now is.

### SB-0020 · 2026-11-08 · White-label guard catches copied reference text and private brand names
**Status:** accepted
**Context:** W1 caught the reference's name but not its words: three contract leads were copied from the reference's docs. Its brand list was empty, so a stale design script with a company name passed, and `generated/` was never scanned.
**Decision:** W1 rejects any contract that contains a phrase from `harness/checks/data/reference-phrases.json` (case and spacing ignored), scans `generated/` for brand names, and reads extra brand names from an untracked `.ds-forbidden-terms` file or `DS_FORBIDDEN_TERMS`. Eight contract leads were rewritten in our own words.
**Why:** The visual reference is for look and naming only (D-036); the guard has to see copying, not just mentions. Private brand names can be guarded without being written into the shipped repo.
**Watch out:** The phrase list only knows what a review found; extend it when a new copy is caught.

### SB-0019 · 2026-11-08 · Incident: a rebranded install failed six of its own behavior specs
**Status:** incident
**Context:** The white-label proof (fresh clone, new primary, font and round radius) passed every check, but six specs (Alert, Card, Empty, Item) failed: they asserted the default brand's radius in px.
**Decision:** Specs read lengths from tokens with the `tokenLength` helper, as colors already did with `tokenColor`.
**Why:** A test that only passes for one brand is not white-label.
**Watch out:** Assertions on control heights and paddings are still in px; see SB-0021.

### SB-0018 · 2026-11-08 · Incident: production builds shipped components that never upgraded
**Status:** incident
**Context:** `package.json` `sideEffects` listed only `src/components/**`. The bundler treated the barrel `src/index.ts` and `tokens.css` as side-effect free and dropped them, so the static Storybook (and any consumer bundle importing the package for registration) defined no elements. Every CI-style behavior test timed out. The dev server doesn't tree-shake, so local runs hid it; CI had never run (no remote).
**Decision:** `sideEffects` lists the barrel, every component file and the token CSS. A harness test requires every file that calls `customElements.define`, the barrel and `tokens.css` to match a pattern.
**Why:** Registration is a side effect; the build must never be allowed to drop it.
**Watch out:** Run the behavior suite against the static build (`CI=true`) before a release, not only against the dev server.

### SB-0017 · 2026-11-08 · The element and CSS prefix is rebrandable
**Status:** accepted
**Context:** `harness.config.json` names the prefix (`ds`) and the harness reads it, but component sources, contracts, stories, tests and docs spelled `ds-`, `--ds-` and `Ds*` by hand, so changing the config broke everything.
**Decision:** Keep `ds` as the shipped default and rebrand with a codemod: `ds prefix <new>` (or `ds init --prefix <new>`) rewrites tags, custom properties and `Ds*` identifiers in sources, contracts, tests and docs, updates the config and rebuilds generated files; check P1 rejects component sources whose element names or custom properties ignore the configured prefix.
**Why:** Rewriting the source keeps the code readable and greppable; a runtime prefix would make every tag, selector and test string dynamic. P1 keeps a half-done or hand-made rename from passing.
**Watch out:** The codemod is text-based: names that merely start with `ds-` (`ds-portable`, `ds-allow-literal`) are kept on purpose; the decision log, `generated/` and the harness's own tests are not rewritten, and the Penpot file needs a re-sync after a rename (D1 warns).

### SB-0016 · 2026-11-08 · Incident: four stories crashed after the docs-page change
**Status:** incident
**Context:** Docs pages were switched to render each contract.md; four story files used the helper without importing it.
**Decision:** Fixed the imports; `npm run typecheck` now also typechecks stories (tsconfig.stories.json).
**Why:** Stories were excluded from typecheck, and lint can't see undefined names in TypeScript, so 42 behavior tests timed out instead of a fast, clear error.
**Watch out:** The pre-commit hook runs the checks, not the behavior tests; run `npm run test:component` before committing changes to stories or helpers.

### SB-0015 · 2026-11-08 · Incident: two builders gave the same semantic token different values
**Status:** incident
**Context:** Parallel builders both added `space.stack.xs` and `space.stack.lg` with different values.
**Decision:** Kept the first meaning, gave the other intent new names (`space.stack.tight`, `space.stack.loose`) and re-pointed those contracts; merges stop on any value clash instead of picking a side.
**Why:** Picking a side would silently resize components that were already tested.
**Watch out:** The stack scale now has near-duplicates (xs/snug, lg/xl); consolidate it in one change with every affected contract.

### SB-0014 · 2026-11-08 · Incident: brand ramp and semantic token shared a path
**Status:** incident
**Context:** With a brand color, the foundation ramp was `color.primary.*` while `color.primary` is a semantic token; Style Dictionary merged them and lost references, so every rebrand failed.
**Decision:** The brand ramp is `color.brand.*`; check T1 rejects any path that is both a token and a group.
**Why:** Our own resolver used flat paths and could not see the collision; only the merging build did.
**Watch out:** Name new foundation groups so they never equal a semantic token path.

### SB-0013 · 2026-11-08 · Incident: tokens.css header closed its own comment
**Status:** incident
**Context:** The generated header read "spec/components/*/contract.json"; the `*/` ended the comment early and browsers dropped the whole `:root` rule, so no token applied.
**Decision:** Neutral header text and a regression test that the first rule is the `:root` selector.
**Why:** PostCSS is lenient and parsed it; only a browser showed the failure.
**Watch out:** Never put glob paths in generated CSS comments.

### SB-0012 · 2026-11-08 · Radio Group: native radios, the group owns the semantics
**Context:** Each ds-radio-group-item renders a native radio in its own shadow root, so the browser sees every radio as a group of one.
**Decision:** The ds-radio-group element is form-associated (name, value, required, validity) and owns the roving tab stop; it sets checked, tabindex, aria-posinset and aria-setsize on its items. Toggle Group uses aria-pressed buttons (not radios) in single mode because a pressed item can be cleared.
**Why:** Keeps native radio semantics per item while the group restores what the shadow boundary hides (arrow keys, one tab stop, set position, group validity).
**Watch out:** Chromium's accessibility tree doesn't expose posinset/setsize for these; tests assert the DOM attributes.

### SB-0011 · 2026-11-08 · Owner pre-approves all remaining waves
**Context:** The owner asked to complete every phase without being asked (2026-11-08).
**Decision:** The planning gate still runs (contract, check, plan.md for every component), but each plan is recorded as approved by this decision instead of a per-wave approval. Test-first, checks, parity audit and review before beta are unchanged.
**Why:** Keep the gate's artifacts and quality bar while removing the wait.
**Watch out:** Decisions a plan would normally ask about are taken with the recommendation and listed in that plan's open questions as answered, so the owner can revisit them.

### SB-0010 · 2026-11-08 · First Penpot sync: what the adapter learned
**Context:** First real sync of tokens, Spinner, Button (44 variants) and Input (3 states) to the scratch file "MCP Test 2".
**Decision:** Keep the adapter rules that made it work: themes take set objects, not names; components are made from boards, never bare SVG shapes; imported SVG strokes are bound to the variant foreground token; managed shapes are named "[ds] …" and replaced on each sync; new components are placed below everything on the page. Penpot rejects negative shadow spread, so Tailwind's md/lg spread (-1px, -3px) is clamped to 0 in Penpot only.
**Why:** Each rule fixes a failure seen in the first run; the live read-back (generated/design/penpot.verify.json) matched the spec in light and dark.
**Watch out:** Penpot's md/lg shadows are slightly larger than the code's. Motion tokens (24) are not in Penpot by design. Penpot's default font is used instead of the system font stack.

### SB-0009 · 2026-11-08 · Shadow-DOM controls: what crosses the boundary and what doesn't
**Context:** The review-rangers review and the parity audit of Spinner, Button and Input (reports in docs/parity-audits/) found three shadow-DOM gaps, each reproduced in Chromium.
**Decision:** (1) Form controls handle Enter themselves and call `form.requestSubmit()`, because an input inside a shadow root has no form owner and implicit submission never fires. (2) A prop that shows an error also sets a `customError` validity, so the form blocks submission. (3) Only `aria-label` is forwarded from the host; `aria-labelledby` and `aria-describedby` are not, because ID references don't resolve across shadow roots.
**Why:** Each gap broke a promise in the contract while every test passed; the tests now cover all three.
**Watch out:** Enter submits without a submitter, so a ds-button submit's name/value is not sent on Enter (logged as Input drift).

### SB-0008 · 2026-11-08 · Design file: Penpot only for now
**Context:** Both adapters were proven in spikes; the owner wants to focus.
**Decision:** Build and sync only the Penpot adapter in v1's first phases. The Figma adapter stays designed (spec) but unbuilt.
**Why:** Penpot is free and open source, and its tokens can be imported from files.
**Watch out:** `harness.config.json` `adapters.design.tool` is `penpot`; contracts keep `realizations.design` tool-neutral.

### SB-0007 · 2026-11-08 · Component architecture for the 35 Tier 1 components
**Context:** shadcn/ui is the UI reference; implementation is Lit Web Components built the the reference implementation way.
**Decision:** Parts are separate custom elements named like shadcn's (`ds-card`, `ds-card-header`); compound state uses `@lit/context`; roving focus is one reactive controller generalized from a name-based radio-group mixin; native elements first (checkbox, switch, radio, select, range, ARIA table roles on custom elements); `ds-direction` sets `dir` and components read `:dir(rtl)`. Shared mixins and controllers are added in the wave that first needs them (hammock YAGNI).
**Why:** Native semantics and proven patterns give accessibility for free; shadcn names keep the API familiar.
**Watch out:** Native Select must mirror light-DOM options into its shadow `<select>`; Slider needs one range input per thumb.

### SB-0006 · 2026-11-08 · Button: href, xs sizes, and Spinner in the slice
**Context:** Open question Q4 and current shadcn Button sizes.
**Decision:** `href` renders a native `<a part="button">` with button styling (shadcn's asChild link pattern). Sizes add `xs` (24px) and `icon-xs`. Spinner is built in the slice and Button uses it.
**Why:** Links keep link semantics; sizes match the reference; no throwaway inline spinner.
**Watch out:** With `href`, `type`, `name` and `value` are ignored and `disabled` removes the href (links can't be disabled natively).

### SB-0005 · 2026-11-08 · Button and Input follow shadcn/ui, with three accessibility deviations
**Context:** UI follows shadcn/ui; process follows the contract-first standard; D-001 makes accessibility a requirement.
**Decision:** Button gets shadcn variants and sizes (icon-only via `size="icon"`), plus a `loading` prop. Input gets shadcn's look with label, description and error built in. Deviations: solid 3px focus ring; loading keeps focus; the Input error is announced when it appears.
**Why:** shadcn's ring/50 is below 3:1; the reference implementation's loading drops focus mid-action; an unannounced error is missed by screen-reader users.
**Watch out:** Every deviation is listed in the contract's `realizations.*.drift` so it can be revisited.

### SB-0004 · 2026-11-08 · Default theme is shadcn/ui "neutral", with three contrast fixes
**Context:** The default install should look like shadcn/ui and stay white-label.
**Decision:** brand.config generates Tailwind's neutral ramp and shadcn's theme variables. Changed from shadcn: `input` border neutral-500 (was neutral-200), `ring` neutral-500 / dark neutral-400 (was neutral-400 at 50%), light `muted` neutral-50 (was neutral-100).
**Why:** Check T6 found those three below WCAG 2.1 AA (1.4.11 for borders and focus, 1.4.3 for muted text).
**Watch out:** A team restyling to exact shadcn values will see T6 fail; that is intended.

### SB-0003 · 2026-11-08 · Components are built test-first
**Context:** Quality has to be proven, not asserted.
**Decision:** `features.testFirst = true`. Behavior specs (Playwright, axe) are written from the contract and must fail before implementation.
**Why:** A spec that never failed may not test anything.
**Watch out:** Tests are not edited to fit code; the contract changes first.

### SB-0002 · 2026-11-08 · Component creation follows the contract-first standard (generalized from a production design system)
**Context:** the reference implementation's contract pair, file layout and Lit patterns are a proven structure.
**Decision:** Contract format, file layout (`<Name>.ts`, `.scss`, generated `.styles.ts`, `.stories.ts`), `FormAssociated` and `NativeControl` mixins, behavior specs, this decision format, the simplicity debt log, and the hammock, review-rangers and playwright-worker skills. Kept from ds-portable: three token layers (component tokens only in component CSS), all-English docs, shadcn names, sm/default/lg sizes.
**Why:** Reuse a structure that already works, without copying any company's brand, copy or IDs.
**Watch out:** the reference implementation's own accessibility gaps are not inherited (see SB-0005).
