## Summary

What changed and why? Link the issue or decision if there is one.

## Scope

- [ ] Engine and CLI
- [ ] Reference components, contracts, or tokens
- [ ] Storybook or browser tests
- [ ] Public docs
- [ ] Agent guidance or templates
- [ ] Tooling or scripts

## Verification

Run the checks for the outputs this change affects. See [`CONTRIBUTING.md`](../CONTRIBUTING.md).

- [ ] `npm run check`
- [ ] `npm run test:harness` when harness code changed
- [ ] `npm run lint`
- [ ] `npm run typecheck` and `npm run typecheck:harness`
- [ ] `npm run test:install` once, before the first `npm run test:component`
- [ ] `npm run test:component` when a component change needs browser tests
- [ ] `npm run check:plugin` when the plugin or agent catalog changed
- [ ] `evidence red`/`green`/`ready` recorded for a new or changed component
- [ ] `npm run docs:build` when the docs site changed
- [ ] `npm run verify` for the full pre-merge gate
- [ ] `npm run test:reference-sync` and the template diff reviewed when a file pinned in the starter skeleton changed
- [ ] Generated diffs reviewed alongside their sources

## Notes

Known limitations and follow-up work.
