---
paths:
  - "src/components/**"
  - "src/mixins/**"
  - "spec/components/**"
  - "playwright/tests/**"
---

# Rule: form-associated-controls

Every component that stands in for a native form control (checkbox, checkbox option, radio, switch, input, select, and any later one) must be form-associated from its first implementation, through the shared mixin `src/mixins/form-associated.ts`. It is never deferred to a later change or left as a contract open question.

The mixin's surface is the typed source of truth — read `src/mixins/form-associated.ts` for `formValue`/`formReset`/`formStateRestore`/`validationAnchor`, the lifecycle callbacks and the validity sync, and `src/mixins/native-control.ts` for what a control wrapping a native `<input>` gets (label forwarding, delegatesFocus, composed `change`). Implement only the four hooks; don't call `attachInternals()` a second time. A `NativeControl` renders `this.describedBy` and `this.renderDescription()` and wires `syncFocusVisible`/`handleBlur`/`handleChange` on the input, or the description and focus ring silently disappear. The contract records `name`/`value`/`required` and `accessibility.formAssociation`, and C3 holds the code to it. The Playwright behavior spec covers FormData, `form.reset()`, `<fieldset disabled>` and re-enable, `required` validity and `<label for>` activation (helpers in `playwright/helpers/forms.ts`).

Gotchas the types do not give you:

- `isDisabled` (not `this.disabled`) also covers a `<fieldset disabled>` ancestor and must never overwrite the author's `disabled` attribute. Render the inner control with `?disabled=${this.isDisabled}` and style a dimmed host with `:host(:disabled)`, not `:host([disabled])`.
- A `<label for>` clicks the host itself: forward a click whose `composedPath()[0]` is the host to the inner control. But it doesn't *name* it — the browser names the host, a generic node, while the role lives on the inner control. Keep the component's own accessible-name prop (`label`).
- Call `syncFormState()` synchronously in the user-input handler, not only from `updated()`: `change` fires before the next render, and a `change` listener reading `FormData` must see the new value. A composite that syncs from a nested control also has `getUpdateComplete()` await it. The library has no option row (checkbox option, radio option) yet; the first one puts that await, the row click and the row layout in a shared mixin in `src/mixins/` so the second reuses it.
- A group-wide control (radio, radio option) computes its group like the native one and owns exclusivity, the tab stop and arrow keys; its validity anchor gives `valueMissing` "some member required, none selected" for every member. A composite member passes that down to its unnamed nested radio (a composite is the form field itself: no `name` on the nested control). Record the choice in the contract and `spec/decisions/DECISIONS.md`.

**Why:** without form association a control only works under something that carries its state for it, such as a form library with a `setFieldValue` adapter — one adapter per framework. A form-associated control submits in `FormData`, responds to `form.reset()` and `<fieldset disabled>`, validates with `required`/`:invalid`/`reportValidity()` and is activated by `<label for>`. One shared mixin, the pattern Material Web, Shoelace, Lion and Vaadin use, keeps each control to a few lines.
