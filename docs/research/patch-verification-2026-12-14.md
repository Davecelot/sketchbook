# Patch verification: CLI 0.14.1 and plugin 0.4.1 (December 14, 2026)

Evidence record for the 0.14.1 / 0.4.1 patch rehearsal. The patch carries the governance and community files added since 0.14.0, the documentation audit against `docs/content-guidelines.md`, and one CLI presentation fix (the envelope `next` step now prints in human output). No `capabilities` surface changed, so the plugin's CLI range stays `^0.14.0`.

The run used artifacts packed on December 14, 2026 from commit `2cf22e95`. Full scenario results live in the maintainer's sandbox run folder `~/Desktop/Extras/sketchbook-test/runs/2026-12-14-2cf22e95/` (`reports/plugin-results.jsonl`, 47 rows). Nothing was published by this record; the maintainer publishes the CLI and plugin by hand afterwards.

## Results

- `npm run verify:release` passed on the clean prep tree: harness typecheck, starter reference sync, `npm run verify` (33 checks, 476 harness tests pass / 8 skipped / 0 fail, typecheck, lint, audit with 0 vulnerabilities, Storybook build, 1,017 component tests), the plugin gate (173 of 173 unit tests, baselines current), and 18 docs-site browser tests.
- Packed CLI 0.14.1 (1,792 files) installed cleanly from its tarball; `sketchbook init --start library --engine file:<tarball>` in an empty folder and `sketchbook check` in the new project both passed, and `capabilities` reported engine 0.14.1.
- Packed plugin 0.4.1 (52 files) with the packed CLI: 47 of 47 sandbox scenarios passed against a real OpenCode plugin load from the packed artifacts — engine resolution (pinned, bundled, older CLIs), previews that write nothing, preview/apply agreement, stale and cross-project preview rejection, call order for concurrent writes, permission-risk mapping with zero engine runs on denial, typed RPC errors, skills/commands/subagents registration (14 / 12 / 9), and the TUI gap/full-host registrations.

## Limits

macOS only. The sandbox scenarios load the installed plugin end to end, but the manual real-host pass in the [plugin release checklist](../opencode-plugin-release.md) (a live OpenCode session) was not rerun for this patch; the latest real-host evidence remains the December 13, 2026 run recorded in [rc-verification-2026-12-13.md](./rc-verification-2026-12-13.md).
