# Release candidate verification: CLI 0.14.0 and plugin 0.4.0 (December 13, 2026)

Evidence record for the release-candidate sandbox run behind the 0.14.0 CLI and 0.4.0 plugin release. The run used the packed artifacts in the maintainer's `sketchbook-test` sandbox at `~/Desktop/Extras/sketchbook-test/rc-0d2b8f72.JNG4iK`; nothing in this repository, npm, tags or Figma was touched. The full result set lives in that checkout's `reports/` directory (`cli-results-fix.jsonl`, `plugin-results-fix.jsonl`, per-case logs, screenshots and real-model transcripts). This page records the report and its resolution.

## What ran

Origin `main` at 0d2b8f72, tested from a fresh clone with `npm ci`, packed, and verified on macOS.

| Phase | What | Result |
|---|---|---|
| 0 | Fresh clone, `npm ci`, packs, forbidden-term/secret scan, fingerprints | all pass |
| 1 | check, test:harness, typecheck, lint, audit, check:plugin, selftest, verify (1,017 component tests), test:docs | 10/10 green |
| 2 | CLI cases (init starters/options, agent profiles, existing projects, read-only, mutating, checks, harness, upgrades, environments) | 255 cases, 234 pass; failures mapped to findings 1–5 below or to test expectations |
| 2 | Interactive CLI (menu, workspace, harness picker) in a real terminal | works; screenshots in the sandbox record |
| 3 | Plugin scenarios S1–S7 + X1–X14 (engine resolution, previews, stale/foreign previews, permissions, concurrency, cancel, timeouts, skills/commands/subagents, old CLIs 0.10–0.12) | 42/47 pass |
| 3 | Real OpenCode 2.4.5 host: mock host check, real model "make buttons rounder", typography change, `/check`, init in an empty folder | all completed; 2 issues found |
| 3 | TUI: palette status/preview/apply/operations, "open a session first", permission prompt | works with `--standalone`; status broken on the shared background service |
| 4 | Release rehearsal in a throwaway copy: bump to 0.14.0, plugin sync, check:plugin, pack (1,787 files), pre-push gate | all pass (runbook order confirmed) |

The OpenCode Desktop app was not driven: it is the maintainer's running app with live sessions.

## Findings fixed before the release

The first pass ended "not ready to publish", with five blockers:

1. **Same version, different content** — the RC said 0.13.0 while npm had the old 0.13.0, so plugin-created projects ran checks against the published engine's differing catalog, and preview identity used the version string only (X4b). Fixed by bumping the CLI to 0.14.0 and the plugin to 0.4.0 with `^0.14.0`.
2. **Plugin `init` refused its own config** — in an empty folder with only `opencode.json`, `init` said the folder already had files. Fixed by ignoring `opencode.json`, `.opencode/` and `AGENTS.md` next to `.git` in `harness/commands/bootstrap.mts`.
3. **`propagate --json` was not JSON** — npm scripts printed to stdout before the envelope. Fixed by sending child-script output to stderr when `--json` is set.
4. **Plugin slash commands shadowed host built-ins** — Sketchbook's `/init` replaced OpenCode's own. Fixed by registering commands as `sketchbook-<name>`, as the docs already said.
5. **Previews listed fewer files than the real run wrote** — the regeneration step's writes were missing from plugin previews and CLI `--dry-run` output for `prefix`, `add`, `remove`, `kits add` and `sync tokens`. Fixed by collecting the generate step's writes into the dry-run result.

Eight more bugs were fixed in the same round (items 6–13 of the original report), including `add Date Picker --blank` needing a registry entry first, `approve --diff` on catalog components, `icons add` without the opt-in `lucide-static`, and `explain` rejecting CSS variable names.

Found during the rerun itself: plugin changes started together could run out of call order (X5) — calls now share one capabilities load per engine, with a unit test that fails without the fix; `tokens import apply` on a source with no modes wrote light colors into dark and now warns with the token names (F2i); `icons remove` of a missing icon created `spec/icons.json` and now writes nothing (F9e).

Case expectations corrected after behavior changes: D4a, E2s, F11c, G3, F9a/F9b, X11.

## Final results (packed CLI 0.14.0, plugin 0.4.0)

- CLI cases: **256/256 pass** (`reports/cli-results-fix.jsonl`)
- Plugin scenarios: **47/47 pass** (`reports/plugin-results-fix.jsonl`)
- Plugin unit tests: **173/173 pass**
- Harness tests: **476 pass / 0 fail** (8 skipped by design)
- Component tests: **1,017 passed**
- Every other `verify` step passes. The only gates still red at the time were the two `git diff --exit-code` steps (`verify`, `check:plugin`); they pass once the changes are committed, which happened in the same week.

## Known leftovers

`tokens preset` rewrites `brand.config.json` from compact to expanded formatting (kept, consistent with every tokens write). The TUI status palette's "RPC is unavailable" on OpenCode's shared background service (item 15, the phase 3 TUI row above) was fixed in the same round: TUI calls now name the project folder, and the rerun on a real OpenCode 2.4.5 host showed CLI 0.14.0 in the palette status. Items 22–26 of the original report are recorded as nice-to-haves in the sandbox copy of the report.
