# Public API & interop — repo conventions

Naming and event basics (dash-case attributes, camelCase properties,
native-like event names that bubble and compose, methods callable only
after `customElements.whenDefined()`) follow standard practice; the
authoritative shape is the contract schema (`spec/schemas/contract.schema.json`)
and the vocabulary in `spec/api.json`.

Repo-specific calls:

- The public API is attributes + properties + events + slots, and it is
  already in `contract.json` when implementation starts — never invent
  surface in code.
- Attributes for simple declarative config; properties for complex data.
  A boolean attribute is true by presence: `hide-label="false"` is true.
- Theming goes through the token layer: component tokens alias semantic
  tokens; `--sb-<component>-*` variables are the public override hook.
  `rule:tokens-through-the-harness` owns the layering.
- Ship TypeScript definitions with the component (generated exports).
- Interop caveats to remember when a consumer reports odd behavior:
  React 19 forwards custom events verbatim, Vue needs `.prop` binding for
  object properties. Don't bend the component API for a framework.
- Production anti-patterns to avoid: flash of un-upgraded content, naive
  shadow-DOM SSR (deferred repo-wide), and app-level logic inside components.
