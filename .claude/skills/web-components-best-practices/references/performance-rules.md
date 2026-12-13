# Performance — priority order

Fix higher-priority issues first; a CRITICAL waterfall or bundle problem
outweighs a dozen LOW micro-optimizations. The ordering is the point.

1. **CRITICAL — async waterfalls.** Independent async calls run
   concurrently (`Promise.all`); defer an `await` into the branch that
   needs its result. Applies inside lifecycle callbacks too.
2. **CRITICAL — bundle size.** Import only what the element renders; avoid
   pulling a dependency for one function.
3. **HIGH — SSR / Declarative Shadow DOM.** Currently deferred repo-wide;
   note it, don't build it opportunistically.
4. **MEDIUM-HIGH — client-side data fetching.** Cache and deduplicate
   requests a component would repeat.
5. **MEDIUM — attribute-driven re-render cost.** In Lit, avoid updating a
   property on every event when the derived value doesn't change.
6. **LOW-MEDIUM / LOW — JS hot paths and advanced patterns.** Only once
   profiling justifies them.

Enforced elsewhere: `npm run test:component` covers behavior; this file is
judgment, not a checklist.
