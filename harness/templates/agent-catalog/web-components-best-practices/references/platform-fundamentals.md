# Platform fundamentals — what Lit covers, what stays yours

Lit already satisfies the platform contracts: constructor restrictions
(no attribute/DOM work before `connectedCallback`), complete
`observedAttributes` (generated from `@property()`), and two-way
attribute/property reflection (`@property({ reflect: true })`). Read
the [Lit component docs](https://lit.dev/docs/components/lifecycle/) and
[MDN custom elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components)
for those rules when writing a component outside the usual pattern; do
not re-derive them by hand here.

What stays the author's responsibility in this repo:

| Priority | Rule |
| --- | --- |
| HIGH | `::part()` + CSS custom properties are the public styling API; `--sb-<component>-*` variables are the override hook |
| HIGH | Form-associated elements use `ElementInternals` via `src/mixins/form-associated.ts` (form controls only) |
| HIGH | Focus delegation and ARIA forwarding do not happen automatically — see `a11y-checker` Pattern 5 and `src/mixins/native-control.ts` |
| MEDIUM | `::slotted()` for base styles on projected content; `slotchange` to react to it |
| MEDIUM | `:state()` / `CustomStateSet` for internal-state styling hooks (`NativeControl` syncs `:state(focus-visible)`) |
| LOW-MEDIUM | `:defined` to avoid flash of un-upgraded content |

Repo gotcha: observers set up in `firstUpdated` must re-attach in
`connectedCallback`, and values derived from slotted content are read at
render, not cached on `slotchange`.
