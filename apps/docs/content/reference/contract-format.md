---
title: "Contract format"
description: "Look up the fields, names, and lifecycle statuses a component contract accepts."
order: 20
---

Start with `spec/components/<name>/contract.json` when you want to see what a component declares. Check C1 validates it against `spec/schemas/contract.schema.json`, and C3 compares the code with the contract.

## Top-level fields

The schema allows only these fields.

| Field | Purpose | Required |
| --- | --- | --- |
| `component` | Component name, for example `Badge`. | Yes |
| `tag` | Custom element tag, for example `sb-badge` or `team2-badge`. The prefix starts with a lowercase letter and can include digits after it. | Yes |
| `status` | Lifecycle status (see below). | Yes |
| `platforms` | Where the component exists, for example `web`, `design`. | Yes |
| `summary` | One-sentence description. | Yes |
| `props` | The component API: each prop with type, values, default and note. | Yes |
| `anatomy` | Named parts, their role and parent. | Yes |
| `accessibility` | Role, native element, accessible name, target size, keyboard, ARIA, contrast pairs. | Yes |
| `tokens` | Component tokens, each aliasing a semantic token. | Yes |
| `realizations` | How each platform realizes the contract. | Yes |
| `openQuestions` | Questions with a recommendation, status and answer. | Yes |
| `version` | Contract version. | No |
| `dependsOn` | Other components this one needs. | No |
| `variantMatrix` | Variant combinations. | No |
| `content` | What goes in each slot, whether it is required or repeatable. | No |
| `events` | Events the component dispatches. | No |
| `states` | Interaction states with trigger and the tokens they use. | No |
| `aiHints` | Category, keywords, use cases and anti-patterns for agents. | No |
| `decisions` | Decisions that apply to this component. | No |
| `elements` | Sub-elements of a component family, each checked by C3 against its own API. | No |
| `examples` | Preview examples Studio renders for this component: attributes, slot text, nested children, and properties. | No |
| `$extensions` | The one open section: dotted namespaces such as `design.figma`. | No |

> **Note** Prop, event and state names must come from `spec/api.json` (check A1). Token references must exist (checks C2 and T2).

## Preview examples

`examples` is optional. Each item can set `attrs`, `slot`, `properties`, and nested `children` with a `tag`. Studio renders the first example. Child tags may be unprefixed (`accordion-item`) or use the workspace prefix.

If a contract has no examples, `sketchbook examples` writes defaults from the contract's props, slots, and sub-elements. It does not overwrite examples you already authored. Preview the writes with `sketchbook examples --dry-run`.

## Example

Abridged from `spec/components/badge/contract.json`.

```json
{
  "component": "Badge",
  "tag": "sb-badge",
  "status": "stable",
  "platforms": ["web", "design"],
  "summary": "A small pill that labels or counts something, optionally a link.",
  "props": {
    "variant": {
      "type": "variant",
      "values": ["primary", "secondary", "destructive", "tertiary", "ghost", "link"],
      "default": "primary",
      "reflect": true
    },
    "href": { "type": "text", "default": null }
  },
  "accessibility": {
    "role": "none for a plain badge (text); link for a badge with href",
    "keyboard": { "Tab": "focuses a link badge", "Enter": "follows the link" }
  },
  "tokens": {
    "badge.font-family": "{font.family.body}",
    "badge.font-size": "{font.size.caption}"
  }
}
```

## Lifecycle statuses

The `status` field and the entry in `spec/registry.json` move together. Check R1 requires evidence for each step.

| Status | Meaning | Evidence R1 requires |
| --- | --- | --- |
| `planned` | Registered, no contract content yet. | None. |
| `draft` | Contract written, open questions remain. | The contract exists. |
| `wip` | Implementation in progress. | The contract exists. |
| `beta` | Accepted by a decision, implemented and verified. | An accepted lifecycle decision (cited, `Approved-by:`, over the current contract digest), a coded web realization and behavior spec, C3 parity, and current recorded green evidence (`sketchbook evidence green`). |
| `stable` | Verified and covered end to end. | All beta requirements, plus every entry in `realizations.web.coverage` matched by a recorded passing test. |
| `deprecated` | Superseded. | An accepted deprecation decision only; no outputs required. |
| `code-only` | Legacy beta-equivalent. | Same as `beta`. A demotion or deprecation needs only an accepted superseding decision. |

Stories, design realizations, documentation and audit reports are optional materializations; R1 never requires them. Statuses are authorized by accepted decisions in `spec/decisions/DECISIONS.md` (fields `Component`, `Target-status`, `Approved-by`, `Contract-digest`) plus recorded verification — see SB-0127. Until a component's decisions are migrated, R1 warns about the missing decision (`lifecycle.requireDecisions` makes it an error). The design realization status `out-of-scope` is deprecated: omit the design realization instead; it no longer authorizes any status.

Move a status with `sketchbook promote <names...> --to <status> --by "<name>"`:

- `promote` checks the same gates R1 enforces before writing anything, records the accepted decision (citing it in the contract), and updates the contract and registry statuses together. A batch stops at the first failed preflight with no writes.
- `--propose` records a proposed decision and cites it without accepting anything or moving a status.
- Deprecation and demotion (to a lower status) record a decision only; no output may prevent them.
- `planned`, `draft` and `wip` transitions need no decision, so `promote` does not handle them: set both statuses and run `sketchbook check`.

To adopt the decision-backed lifecycle in an existing project, run `sketchbook migrate lifecycle-decisions`: it proposes a decision for each beta/stable/code-only (and deprecated) component without one, cites it, and reports missing or stale verification and legacy `code-only` / design `out-of-scope` usage. A person then accepts each proposal (`sketchbook check` fails until then). Re-running is a no-op for migrated components. When every component has a decision, `sketchbook migrate lifecycle-decisions --enable` sets `lifecycle.requireDecisions: true` in `harness.config.json`, so a missing decision becomes an error instead of a warning.

A default catalog install carries the accepted decision and the green record that authorizes it, so `sketchbook init` can turn on the gate in the catalog's source repository without making a new project fail its first check: `init` clears that installation-specific switch. Renaming the prefix or a token rewrites the shipped unit and does not ask for the green run again; editing the behavior does.

## Names

Every contract speaks one vocabulary, registered in `spec/api.json`. Check A1 fails on a name that is not registered, and `sketchbook api list` shows each contract against it.

- Prop keys are camelCase; prose spells them dash-case.
- `variant` is emphasis, never `role`. A status tone is `feedback`; a step of size is `size`.
- What a component holds (text, icons, children) is content, not a prop: `label`, `leadingIcon`.
- A boolean that changes the look (`disabled`, `readOnly`, `selected`) is a boolean prop.
- Events are `change`, `input` and `click`; any other event is named with the prefix (`sb-toggle`).

To add a name, register it in `spec/api.json` with its meaning, then use it. `sketchbook api explain <name>` explains one.

## Next steps

- [Contracts](/concepts/contracts/)
- [Add a component](/guides/add-component/)

Source of truth: `spec/schemas/contract.schema.json`, `spec/components/badge/contract.json`, `.claude/skills/contract-author/SKILL.md`, `harness/checks/r1-registry.mts`, `docs/cli.md`
