# Release verification: CLI 0.15.0 and plugin 0.5.0 (December 15, 2026)

Evidence for the 0.15.0 / 0.5.0 release candidates. This is a minor release because `sketchbook measure` adds to the `capabilities` surface (SB-0172).

The artifacts were packed on macOS from a working tree based on `04c97c3d` with the release changes applied but not yet committed. After packing, only documentation, this record and the docs build record (`generated/propagation.json`) changed. Results are in the maintainer's sandbox, `~/Desktop/Extras/sketchbook-test/runs/2026-12-15-04c97c3d-dirty/`.

## Results

- `npm run verify:release` passed with the release changes staged: 492 harness tests (484 pass, 8 skipped, 0 fail), typecheck, lint, audit with 0 vulnerabilities, Storybook build, 1,017 component tests, 173 of 173 plugin unit tests and 18 docs-site browser tests.
- The packed CLI 0.15.0 created a library project that passed `sketchbook check`. `capabilities` reported engine 0.15.0 and listed `measure`, and `measure --propose` rendered a local page and wrote its proposal.
- A project created with 0.14.1, with the Claude layer installed, passed `check` on 0.15.0 before `upgrade`, and after `upgrade` with a locally edited `design-refiner` skill. Before the fix in this release, W1 rejected wording that 0.14.1 itself had shipped in that skill; the wording check now runs only in the catalog source repository.
- The packed plugin 0.5.0 passed 47 of 47 sandbox scenarios with the packed CLI.

## Conditions

- The plugin was repacked with its CLI range set to `^0.15.0`. The repository keeps `^0.14.0` until CLI 0.15.0 is on npm.
- The first scenario run passed 46 of 47. X13 resolved the published CLI 0.14.1 as expected, but compared builds by `harness/cli/docs.mjs`, which is the same in both versions. The run's copy of the script now compares `harness/cli/registry.mjs`, and the full rerun passed.

## Limits

macOS only. The manual live-host pass in the [plugin release checklist](../opencode-plugin-release.md) was not rerun; the latest real-host evidence is the December 13, 2026 run in [rc-verification-2026-12-13.md](./rc-verification-2026-12-13.md).
