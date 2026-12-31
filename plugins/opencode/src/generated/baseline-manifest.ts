// Generated from `sketchbook capabilities --json`; do not edit by hand.
import type { CapabilitiesManifest } from "../shared/manifest.js";

export const BASELINE_MANIFEST: CapabilitiesManifest = {
  "protocolVersion": "1.0.0",
  "envelopeVersion": 1,
  "engine": {
    "name": "@usesketchbook/cli",
    "version": "0.18.0"
  },
  "groups": {
    "project": "Project",
    "components": "Components",
    "tokens": "Tokens",
    "design": "Design file",
    "quality": "Quality",
    "meta": "Help"
  },
  "commands": [
    {
      "name": "init",
      "group": "project",
      "summary": "Set up a design system from a starter, or update the setup in an existing project. Choose --agent to add guidance for your coding tools.",
      "usage": "sketchbook init [--name <value>] [--primary <value>] [--font <value>] [--radius <value>] [--density <value>] [--danger <value>] [--design <value>] [--file <value>] [--prefix <value>] [--start <starter>] [--components <a,b>] [--from <file>] [--yes] [--dir <folder>] [--adopt] [--engine <spec>] [--no-install] [--agent <profiles>] [--with <groups>] [--detach-catalog] [--dry-run] [--json]",
      "args": [],
      "options": {
        "name": {
          "type": "string",
          "description": "Brand or system name"
        },
        "primary": {
          "type": "string",
          "description": "Primary color as #RRGGBB, or \"neutral\" for the shadcn default"
        },
        "font": {
          "type": "string",
          "description": "Font family name (falls back to the system stack)"
        },
        "radius": {
          "type": "string",
          "description": "sharp | soft | round | pill-heavy (sketchbook presets radius)"
        },
        "density": {
          "type": "string",
          "description": "compact | comfortable | spacious"
        },
        "danger": {
          "type": "string",
          "description": "Destructive color as #RRGGBB"
        },
        "design": {
          "type": "string",
          "description": "Design-file adapter: figma | none"
        },
        "file": {
          "type": "string",
          "description": "Figma file key (when design is figma)"
        },
        "prefix": {
          "type": "string",
          "description": "Element and CSS prefix, e.g. acme (acme-button, --acme-*); rewrites sources (see sketchbook prefix)"
        },
        "start": {
          "type": "string",
          "description": "Starting point: blank | foundations | library (default) | library+kits | pick | import | from-codebase (harness/starters)",
          "value": "starter"
        },
        "components": {
          "type": "string",
          "description": "With --start: the components to have (pick needs it; all | none also work); dependencies come along",
          "value": "a,b"
        },
        "from": {
          "type": "string",
          "description": "With --start import: the tokens file; with --start from-codebase: the CSS path or glob to audit",
          "value": "file"
        },
        "yes": {
          "type": "boolean",
          "description": "Confirm what would lose work: with --start, removing components or kits the starter does not include; with brand options or a starter that patches foundations, letting the brand links overwrite hand-edited linked tokens. It never detaches the catalog"
        },
        "dir": {
          "type": "string",
          "description": "Create the project in this folder (new or empty), e.g. a design-system folder inside an existing repository; default: here",
          "value": "folder"
        },
        "adopt": {
          "type": "boolean",
          "description": "In an existing project: add the design system in its own folder (design-system/, or --dir) without changing your files; your package.json gets one script that runs its checks"
        },
        "engine": {
          "type": "string",
          "description": "For new projects, override the engine dependency with an npm version or tag, a local tarball, or a Git URL. A published CLI uses its version range by default. Relative local paths are resolved from the directory where init starts",
          "value": "spec"
        },
        "no-install": {
          "type": "boolean",
          "description": "New project only: skip npm install and the Chromium download (init lists them as next steps)"
        },
        "agent": {
          "type": "string",
          "description": "Install selected agent profiles (comma-separated): claude, codex, gemini, copilot, trae, jetbrains, generic. New projects default to core only",
          "value": "profiles"
        },
        "with": {
          "type": "string",
          "description": "Select the Claude profile and add optional groups (comma-separated): forge. Forge adds the forge-me-a-skill skill",
          "value": "groups"
        },
        "detach-catalog": {
          "type": "boolean",
          "description": "With --start in the catalog source repo (catalog.source true): stop tracking harness/catalog; the components become the team's own"
        }
      },
      "examples": [
        "sketchbook init",
        "sketchbook init --agent claude",
        "sketchbook init --agent codex,trae --dry-run",
        "sketchbook init --dir design-system --start library",
        "sketchbook init --start library",
        "sketchbook init --with forge",
        "sketchbook init --start blank --yes",
        "sketchbook init --start pick --components card,button",
        "sketchbook init --start from-codebase --from \"../app/**/*.css\"",
        "sketchbook init --primary \"#2563EB\" --font Inter --radius round",
        "sketchbook init --density compact --dry-run"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true,
      "project": false
    },
    {
      "name": "harness",
      "group": "project",
      "summary": "Find and install agent skills, rules, and named workflows.",
      "usage": "sketchbook harness [action] [item...] [--agent <client>] [--dry-run] [--json]",
      "args": [
        {
          "name": "action",
          "required": false,
          "description": "`list` (default outside the interactive picker), `show`, or `add`"
        },
        {
          "name": "item",
          "required": false,
          "variadic": true,
          "description": "An ID from `sketchbook harness list`, such as `recommended`, `hammock`, or `rule:contract-first`"
        }
      ],
      "options": {
        "agent": {
          "type": "string",
          "description": "Show discovery and activation guidance for claude, codex, gemini, copilot, trae, jetbrains, generic, opencode, cursor, windsurf, antigravity, kiro (default: generic)",
          "value": "client"
        }
      },
      "examples": [
        "sketchbook harness list",
        "sketchbook harness show hammock --agent opencode",
        "sketchbook harness add hammock --agent opencode --dry-run"
      ],
      "mutates": true,
      "risk": "install",
      "dryRun": true,
      "project": false,
      "subcommands": [
        {
          "name": "list",
          "usage": "sketchbook harness list [--details]",
          "summary": "Find item IDs. Use --details to include integration references.",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook harness list",
            "sketchbook harness list --details"
          ]
        },
        {
          "name": "show",
          "usage": "sketchbook harness show <item>",
          "summary": "Show the item’s files, dependencies, and setup steps for your client.",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook harness show hammock --agent opencode"
          ]
        },
        {
          "name": "add",
          "usage": "sketchbook harness add <item...> [--dry-run]",
          "summary": "Install the items you select and their dependencies without activating hooks. Preview new files, updates, and conflicts with --dry-run.",
          "mutates": true,
          "risk": "install",
          "examples": [
            "sketchbook harness add hammock --agent opencode --dry-run",
            "sketchbook harness add recommended --agent opencode"
          ]
        }
      ]
    },
    {
      "name": "workspace",
      "group": "project",
      "summary": "Review project status and check findings in a read-only terminal workspace. Requires an interactive terminal; use status and check for plain or JSON output.",
      "usage": "sketchbook workspace",
      "args": [],
      "options": {},
      "examples": [
        "sketchbook workspace"
      ],
      "mutates": false,
      "risk": "read",
      "interactiveOnly": true
    },
    {
      "name": "studio",
      "group": "project",
      "summary": "Open Sketchbook Studio, a local dashboard for this workspace, on 127.0.0.1. Install the optional package with `npm install -D @usesketchbook/studio`.",
      "usage": "sketchbook studio [--port <n>] [--root <dir>] [--host <addr>] [--open] [--no-open] [--json]",
      "args": [],
      "options": {
        "port": {
          "type": "string",
          "description": "Port to bind on 127.0.0.1 (default 4317; 0 picks a free port)",
          "value": "n"
        },
        "root": {
          "type": "string",
          "description": "Project root (default: current folder)",
          "value": "dir"
        },
        "host": {
          "type": "string",
          "description": "Bind address. Only 127.0.0.1 is allowed",
          "value": "addr"
        },
        "open": {
          "type": "boolean",
          "description": "Open the dashboard in a browser (default)"
        },
        "no-open": {
          "type": "boolean",
          "description": "Start the server without opening a browser"
        }
      },
      "examples": [
        "sketchbook studio",
        "sketchbook studio --port 4317 --no-open",
        "sketchbook studio --root ."
      ],
      "mutates": false,
      "risk": "read"
    },
    {
      "name": "status",
      "group": "project",
      "summary": "See your active brand, component counts, token overrides, and design sync status.",
      "usage": "sketchbook status [--json]",
      "args": [],
      "options": {},
      "examples": [
        "sketchbook status",
        "sketchbook status --json"
      ],
      "mutates": false,
      "risk": "read"
    },
    {
      "name": "doctor",
      "group": "project",
      "summary": "See what needs attention in your project. Review checks, installed files, agent profiles, and design sync. Uses the same exit codes as sketchbook check.",
      "usage": "sketchbook doctor [--json]",
      "args": [],
      "options": {},
      "examples": [
        "sketchbook doctor",
        "sketchbook doctor --json"
      ],
      "mutates": false,
      "risk": "read"
    },
    {
      "name": "upgrade",
      "group": "project",
      "summary": "Update harness-owned files from the installed engine or a newer Sketchbook source. Preview the files with --dry-run. For a folder or Git URL, use --from. Updating from that source requires --yes when files would change.",
      "usage": "sketchbook upgrade [--from <path|git-url>] [--yes] [--dry-run] [--json]",
      "args": [],
      "options": {
        "from": {
          "type": "string",
          "description": "A newer Sketchbook: a folder, or a git URL (cloned shallowly; its commit is printed)",
          "value": "path|git-url"
        },
        "yes": {
          "type": "boolean",
          "description": "Confirm writing the upstream harness code (required whenever files would change), then run the checks with it"
        }
      },
      "examples": [
        "sketchbook upgrade --from ../sketchbook --dry-run",
        "sketchbook upgrade --from ../sketchbook --yes",
        "sketchbook upgrade --from https://example.com/sketchbook.git --dry-run"
      ],
      "mutates": true,
      "risk": "upgrade",
      "dryRun": true
    },
    {
      "name": "migrate",
      "group": "project",
      "summary": "Move an existing project onto the decision-backed lifecycle: propose lifecycle decisions for statuses that have none, report missing or stale verification, and (with --enable) require decisions from then on.",
      "usage": "sketchbook migrate <topic> [--enable] [--dry-run] [--json]",
      "args": [
        {
          "name": "topic",
          "required": true,
          "description": "lifecycle-decisions"
        }
      ],
      "options": {
        "enable": {
          "type": "boolean",
          "description": "After a clean migration, set lifecycle.requireDecisions in harness.config.json so a missing decision is an error instead of a warning"
        }
      },
      "examples": [
        "sketchbook migrate lifecycle-decisions",
        "sketchbook migrate lifecycle-decisions --enable",
        "sketchbook migrate lifecycle-decisions --dry-run"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true,
      "subcommands": [
        {
          "name": "lifecycle-decisions",
          "usage": "sketchbook migrate lifecycle-decisions",
          "summary": "Propose lifecycle decisions for beta/stable/code-only (and deprecated) components without one, cite them, and report missing or stale verification. Idempotent.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook migrate lifecycle-decisions --dry-run",
            "sketchbook migrate lifecycle-decisions --enable"
          ]
        }
      ]
    },
    {
      "name": "promote",
      "group": "components",
      "summary": "Register the accepted lifecycle decision a status change needs and move the contract and registry statuses together. Preflight checks the same gates R1 enforces before writing; --propose only records a proposal and cites it.",
      "usage": "sketchbook promote <Component Name...> [--to <status>] [--by <name>] [--propose] [--dry-run] [--json]",
      "args": [
        {
          "name": "Component Name",
          "required": true,
          "variadic": true,
          "description": "Components to promote in one batch (one decision each; nothing is written if a preflight fails)"
        }
      ],
      "options": {
        "to": {
          "type": "string",
          "description": "Target status: beta, stable or deprecated. A lower status demotes; the decision-only transitions (planned, draft, wip) are not promote’s job",
          "value": "status"
        },
        "by": {
          "type": "string",
          "description": "The person approving the decision (required for beta and stable; never fabricated)",
          "value": "name"
        },
        "propose": {
          "type": "boolean",
          "description": "Register a proposed decision and cite it, without accepting anything or moving a status"
        }
      },
      "examples": [
        "sketchbook promote button --to beta --by \"Ana Diaz\"",
        "sketchbook promote button switch --to stable --by \"Ana Diaz\"",
        "sketchbook promote alert --to deprecated",
        "sketchbook promote card --to beta --propose",
        "sketchbook promote switch --to stable --by \"Ana Diaz\" --dry-run"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true
    },
    {
      "name": "propagate",
      "group": "project",
      "summary": "Rebuild outputs after a source change and record the build. Use --maintainer to include Storybook and the Docs site. Run the generated design scripts to carry the change into Figma.",
      "usage": "sketchbook propagate [--maintainer] [--json]",
      "args": [],
      "options": {
        "maintainer": {
          "type": "boolean",
          "description": "Also build Storybook and the docs site, and record them for check --maintainer"
        }
      },
      "examples": [
        "sketchbook propagate",
        "sketchbook propagate --maintainer"
      ],
      "mutates": true,
      "risk": "write"
    },
    {
      "name": "generate",
      "group": "project",
      "summary": "Rebuild tokens, styles, and other generated outputs from your project sources. Run npm run generate in an initialized project for the same build.",
      "usage": "sketchbook generate [--json]",
      "args": [],
      "options": {},
      "examples": [
        "sketchbook generate",
        "sketchbook generate --json"
      ],
      "mutates": true,
      "risk": "write"
    },
    {
      "name": "prefix",
      "group": "project",
      "summary": "Change the element and CSS prefix across your project, then rebuild and check the outputs.",
      "usage": "sketchbook prefix <new> [--dry-run] [--json]",
      "args": [
        {
          "name": "new",
          "required": true,
          "description": "Lowercase letters and digits, e.g. acme"
        }
      ],
      "options": {},
      "examples": [
        "sketchbook prefix acme",
        "sketchbook prefix acme --dry-run"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true
    },
    {
      "name": "swap",
      "group": "project",
      "summary": "Change the tool that builds tokens or syncs your design file, then rebuild and check.",
      "usage": "sketchbook swap <output> <adapter> [--file <id>] [--dry-run] [--json]",
      "args": [
        {
          "name": "output",
          "required": true,
          "description": "What to swap: tokens | design"
        },
        {
          "name": "adapter",
          "required": true,
          "description": "tokens: style-dictionary | plain; design: figma | none"
        }
      ],
      "options": {
        "file": {
          "type": "string",
          "description": "Design file key (design figma)",
          "value": "id"
        }
      },
      "examples": [
        "sketchbook swap tokens plain",
        "sketchbook swap design none"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true
    },
    {
      "name": "add",
      "group": "components",
      "summary": "Install a catalog component with its dependencies, or start a new contract with --blank.",
      "usage": "sketchbook add <Component Name...> [--blank] [--dry-run] [--json]",
      "args": [
        {
          "name": "Component Name",
          "required": true,
          "variadic": true,
          "description": "Catalog name (button, \"Button Group\") or a registry entry for --blank"
        }
      ],
      "options": {
        "blank": {
          "type": "boolean",
          "description": "Scaffold an empty contract instead of installing from the catalog"
        }
      },
      "examples": [
        "sketchbook add button",
        "sketchbook add Button Group --dry-run",
        "sketchbook add Date Picker --blank"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true
    },
    {
      "name": "approve",
      "group": "components",
      "summary": "Record a person’s approval of a component’s contract and plan, or carry it over a change that leaves the scope as approved. Check C4 verifies it.",
      "usage": "sketchbook approve [Component Name...] [--by <name>] [--diff] [--carry] [--reason <text>] [--review] [--backfill] [--basis <ref>] [--dry-run] [--json]",
      "args": [
        {
          "name": "Component Name",
          "required": false,
          "variadic": true,
          "description": "Component with spec/components/<name>/contract.json and plan.md (not with --review or --backfill)"
        }
      ],
      "options": {
        "by": {
          "type": "string",
          "description": "The person approving (approve, --backfill) or confirming carried approvals (--review)",
          "value": "name"
        },
        "diff": {
          "type": "boolean",
          "description": "Show what changed since the approval and how the CLI classifies it (none, mechanical, editorial, material). Read-only"
        },
        "carry": {
          "type": "boolean",
          "description": "Carry the approval over a mechanical change, or an editorial one when approval.triage is on. Refuses a material change"
        },
        "reason": {
          "type": "string",
          "description": "With --carry: why the approved scope is unchanged (required for an editorial change)",
          "value": "text"
        },
        "review": {
          "type": "boolean",
          "description": "Show the saved changes for each pending editorial carry. With --by, confirm the batch only if every carry still matches the current scope"
        },
        "backfill": {
          "type": "boolean",
          "description": "Write a record for every plan that has none (needs --by and --basis)"
        },
        "basis": {
          "type": "string",
          "description": "With --backfill: what the original approval rests on (for example SB-0011); \"Approved under SB-NNNN\" or another approved Status line on the plan wins",
          "value": "ref"
        }
      },
      "examples": [
        "sketchbook approve switch --by \"Ana Diaz\"",
        "sketchbook approve switch --diff",
        "sketchbook approve switch --carry --reason \"Reworded the summary\"",
        "sketchbook approve --review",
        "sketchbook approve --review --by Ana",
        "sketchbook approve --backfill --by Ana --basis SB-0011 --dry-run"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true
    },
    {
      "name": "remove",
      "group": "components",
      "summary": "Remove a component you no longer use. Review dependencies and local edits before removing it.",
      "usage": "sketchbook remove <Component Name...> [--yes] [--dry-run] [--json]",
      "args": [
        {
          "name": "Component Name",
          "required": true,
          "variadic": true,
          "description": "Installed component (button, \"Button Group\")"
        }
      ],
      "options": {
        "yes": {
          "type": "boolean",
          "description": "Confirm removing a component the catalog cannot bring back as it is (team-made or customized)"
        }
      },
      "examples": [
        "sketchbook remove badge",
        "sketchbook remove spinner --dry-run",
        "sketchbook remove my-widget --yes"
      ],
      "mutates": true,
      "risk": "delete",
      "dryRun": true
    },
    {
      "name": "list",
      "group": "components",
      "summary": "Browse installed and available components and see which dependencies they need.",
      "usage": "sketchbook list [--installed] [--available] [--json]",
      "args": [],
      "options": {
        "installed": {
          "type": "boolean",
          "description": "Only installed components (including ones the team made)"
        },
        "available": {
          "type": "boolean",
          "description": "Only catalog components not installed yet"
        }
      },
      "examples": [
        "sketchbook list",
        "sketchbook list --available",
        "sketchbook list --installed --json"
      ],
      "mutates": false,
      "risk": "read",
      "project": false
    },
    {
      "name": "kits",
      "group": "components",
      "summary": "Browse template kits, install a kit with its components, or remove one.",
      "usage": "sketchbook kits [action] [kit...] [--yes] [--dry-run] [--json]",
      "args": [
        {
          "name": "action",
          "required": false,
          "description": "list (default) | add | remove"
        },
        {
          "name": "kit",
          "required": false,
          "variadic": true,
          "description": "Kit id(s), e.g. sign-in settings"
        }
      ],
      "options": {
        "yes": {
          "type": "boolean",
          "description": "remove: confirm removing a kit whose files differ from the catalog (your edits are only in git)"
        }
      },
      "examples": [
        "sketchbook kits list",
        "sketchbook kits add sign-in --dry-run",
        "sketchbook kits remove dashboard",
        "sketchbook kits remove dashboard --yes"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true,
      "subcommands": [
        {
          "name": "list",
          "usage": "sketchbook kits list",
          "summary": "List available and installed template kits.",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook kits list"
          ]
        },
        {
          "name": "add",
          "usage": "sketchbook kits add <kit...>",
          "summary": "Install template kits and their components.",
          "mutates": true,
          "risk": "install",
          "examples": [
            "sketchbook kits add sign-in --dry-run"
          ]
        },
        {
          "name": "remove",
          "usage": "sketchbook kits remove <kit...>",
          "summary": "Remove installed template kits.",
          "mutates": true,
          "risk": "delete",
          "examples": [
            "sketchbook kits remove dashboard"
          ]
        }
      ]
    },
    {
      "name": "tokens",
      "group": "tokens",
      "summary": "Set foundation values, rename semantic tokens, or trace the impact of a change.",
      "usage": "sketchbook tokens <subcommand> [args...] [--value <v>] [--light <v>] [--dark <v>] [--type <type>] [--pair <fg:bg>] [--kind <text|large-text|ui>] [--against <ref>] [--from <dtcg|css>] [--name <n>] [--only <semantic|foundation|mapped>] [--min-confidence <0.6>] [--map <file>] [--preset <id>] [--out <file>] [--answers <file.json>] [--all] [--yes] [--verbose] [--no-record] [--dry-run] [--json]",
      "args": [
        {
          "name": "subcommand",
          "required": true,
          "description": "rebuild | set | preset | presets | diff | impact | add | remove | rename | rename-plan | import | scratch | overrides"
        },
        {
          "name": "args",
          "required": false,
          "variadic": true,
          "description": "The subcommand's arguments (see below)"
        }
      ],
      "options": {
        "value": {
          "type": "string",
          "description": "add: mode-less value (alias like {space.4}, or a literal)",
          "value": "v"
        },
        "light": {
          "type": "string",
          "description": "add: value for light-role modes",
          "value": "v"
        },
        "dark": {
          "type": "string",
          "description": "add: value for dark-role modes",
          "value": "v"
        },
        "type": {
          "type": "string",
          "description": "add: $type when it cannot be inferred (color, dimension, number, …)",
          "value": "type"
        },
        "pair": {
          "type": "string",
          "description": "add: also declare a contrast pair (fg:bg or fg/bg) in spec/tokens/contrast.json",
          "value": "fg:bg"
        },
        "kind": {
          "type": "string",
          "description": "add: kind of the contrast pair (default text)",
          "value": "text|large-text|ui"
        },
        "against": {
          "type": "string",
          "description": "diff: git ref to compare with (default HEAD)",
          "value": "ref"
        },
        "from": {
          "type": "string",
          "description": "import: source format (default: from the file, .css/.scss is css, .json or a folder is dtcg)",
          "value": "dtcg|css"
        },
        "name": {
          "type": "string",
          "description": "import: proposal name (default: the file name)",
          "value": "n"
        },
        "only": {
          "type": "string",
          "description": "import apply: only semantic (alias mapped) or only foundation entries",
          "value": "semantic|foundation|mapped"
        },
        "min-confidence": {
          "type": "string",
          "description": "import apply: skip entries below this confidence",
          "value": "0.6"
        },
        "map": {
          "type": "string",
          "description": "rename: read a JSON list of semantic token renames",
          "value": "file"
        },
        "preset": {
          "type": "string",
          "description": "rename-plan: pick a naming preset from tokens rename-plan",
          "value": "id"
        },
        "out": {
          "type": "string",
          "description": "rename-plan: write the list to this new JSON file",
          "value": "file"
        },
        "answers": {
          "type": "string",
          "description": "scratch: answers (name, primary, neutral, font, scale, spacing, radius, density, motion, elevation, contrast)",
          "value": "file.json"
        },
        "all": {
          "type": "boolean",
          "description": "overrides reset: every override"
        },
        "yes": {
          "type": "boolean",
          "description": "overrides reset --all: confirm without asking; any mutating subcommand: let the brand links overwrite hand-edited linked tokens"
        },
        "verbose": {
          "type": "boolean",
          "description": "impact: list every file reference"
        },
        "no-record": {
          "type": "boolean",
          "description": "Do not propose an SB decision record (each mutating call that changes a file proposes one otherwise)"
        }
      },
      "examples": [
        "sketchbook tokens rename-plan",
        "sketchbook tokens rename-plan --preset on-role-colors --out token-renames.json",
        "sketchbook tokens rename --map token-renames.json --dry-run",
        "sketchbook tokens set typography.family Inter --dry-run",
        "sketchbook tokens impact color.border",
        "sketchbook tokens import theme.css --from css"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true,
      "subcommands": [
        {
          "name": "rebuild",
          "usage": "sketchbook tokens rebuild",
          "summary": "Rebuild foundations and linked tokens from the current brand, preserving recorded and hand-edited foundation overrides. Review the dry run first.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook tokens rebuild --dry-run",
            "sketchbook tokens rebuild"
          ]
        },
        {
          "name": "set",
          "usage": "sketchbook tokens set <key> <value>",
          "summary": "Set one value in brand.config.json by dot path (validated against the schema and the catalog); a .preset key replaces its sibling fine overrides.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook tokens set typography.family Inter",
            "sketchbook tokens set spacing.preset grid-8 --dry-run",
            "sketchbook tokens set color.primary \"#0F766E\""
          ]
        },
        {
          "name": "preset",
          "usage": "sketchbook tokens preset <foundation> <id>",
          "summary": "Switch a foundation to a catalog preset. <foundation> is a family (typeScale), its config key (typography.scale) or an area (typography, color, z-index).",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook tokens preset spacing grid-8 --dry-run",
            "sketchbook tokens preset typography perfect-fourth",
            "sketchbook tokens preset motion material-like"
          ]
        },
        {
          "name": "presets",
          "usage": "sketchbook tokens presets [foundation]",
          "summary": "List the standards catalog (same as sketchbook presets); an area lists each of its families.",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook tokens presets",
            "sketchbook tokens presets color"
          ]
        },
        {
          "name": "diff",
          "usage": "sketchbook tokens diff [--against <ref>]",
          "summary": "CSS custom properties added, removed and changed per mode: generated/css/tokens.css now vs a git ref (default HEAD).",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook tokens diff",
            "sketchbook tokens diff --against main"
          ]
        },
        {
          "name": "impact",
          "usage": "sketchbook tokens impact <token-path | --css-var>",
          "summary": "What depends on a token: semantic aliases, brand links, contracts (component tokens, contrast pairs), and stories, specs, .storybook and patterns using its CSS variable.",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook tokens impact color.primary",
            "sketchbook tokens impact color.neutral.900"
          ]
        },
        {
          "name": "add",
          "usage": "sketchbook tokens add <semantic.path> (--value v | --light v --dark v) [--type t] [--pair fg:bg --kind text|large-text|ui]",
          "summary": "Add a semantic token: one mode-less value (--value) or one per mode (--light, --dark; modes by role); optionally a contrast pair.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook tokens add color.highlight --light \"{color.neutral.100}\" --dark \"{color.neutral.800}\" --pair color.foreground:color.highlight",
            "sketchbook tokens add space.section --value \"{space.16}\""
          ]
        },
        {
          "name": "remove",
          "usage": "sketchbook tokens remove <semantic.path>",
          "summary": "Remove a semantic token from every semantic file; refused (with the impact) while anything depends on it.",
          "mutates": true,
          "risk": "delete",
          "examples": [
            "sketchbook tokens remove color.legacy-accent --dry-run"
          ]
        },
        {
          "name": "rename",
          "usage": "sketchbook tokens rename [<old> <new> | --map <file>] [--dry-run] [--details]",
          "summary": "Rename one semantic token or group, or use --map to rename several tokens together. Updates references and checks the whole change before writing.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook tokens rename --map token-renames.json --dry-run",
            "sketchbook tokens rename --map token-renames.json",
            "sketchbook tokens rename color.muted color.subtle --dry-run"
          ]
        },
        {
          "name": "rename-plan",
          "usage": "sketchbook tokens rename-plan [--preset <id> --out <file>] [--dry-run]",
          "summary": "List naming presets, or write an editable JSON rename list. Does not change tokens or overwrite a file.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook tokens rename-plan",
            "sketchbook tokens rename-plan --preset on-role-colors --out token-renames.json"
          ]
        },
        {
          "name": "import",
          "usage": "sketchbook tokens import <file|folder> --from dtcg|css [--name n] | import apply <name|proposal file> [--only semantic|foundation|mapped] [--min-confidence 0.6]",
          "summary": "Parse existing tokens (DTCG / Tokens Studio, one file or a folder of sets, CSS custom properties) into generated/import/<name>.proposal.json with a proposed mapping; \"import apply\" writes a reviewed proposal into brand.config and the semantic files.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook tokens import tokens.json --from dtcg",
            "sketchbook tokens import theme.css --from css --name brand",
            "sketchbook tokens import apply brand --dry-run",
            "sketchbook tokens import apply generated/import/brand.proposal.json"
          ]
        },
        {
          "name": "scratch",
          "usage": "sketchbook tokens scratch [--answers file.json]",
          "summary": "Restart the foundations: a minimal brand.config.json from answers (a JSON file, or questions when interactive; defaults otherwise). The semantic interface is kept.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook tokens scratch --dry-run",
            "sketchbook tokens scratch --answers answers.json"
          ]
        },
        {
          "name": "overrides",
          "usage": "sketchbook tokens overrides list | reset <path> | reset --all [--yes]",
          "summary": "Hand edits kept in spec/tokens/overrides.json: list them, reset one to the generated value (a hand-added token is removed), or reset all (asks unless --yes).",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook tokens overrides list",
            "sketchbook tokens overrides reset radius.md",
            "sketchbook tokens overrides reset --all --yes"
          ]
        }
      ]
    },
    {
      "name": "presets",
      "group": "tokens",
      "summary": "Browse foundation presets by family, with their values and sources.",
      "usage": "sketchbook presets [family] [--json]",
      "args": [
        {
          "name": "family",
          "required": false,
          "description": "A family id, e.g. spacing, typeScale, motion"
        }
      ],
      "options": {},
      "examples": [
        "sketchbook presets",
        "sketchbook presets motion"
      ],
      "mutates": false,
      "risk": "read",
      "project": false
    },
    {
      "name": "brand",
      "group": "tokens",
      "summary": "Add, list, or switch brands that share the same semantic token names.",
      "usage": "sketchbook brand [action] [name] [--from <current|brand>] [--yes] [--dry-run] [--json]",
      "args": [
        {
          "name": "action",
          "required": false,
          "description": "list (default) | add | use | build"
        },
        {
          "name": "name",
          "required": false,
          "description": "Brand name (lowercase), for add and use"
        }
      ],
      "options": {
        "from": {
          "type": "string",
          "description": "add: start from brand.config.json (current, default) or another brand",
          "value": "current|brand"
        },
        "yes": {
          "type": "boolean",
          "description": "use: confirm overwriting brand.config.json edits saved in no brand file, and clearing foundation overrides"
        }
      },
      "examples": [
        "sketchbook brand add ocean --from current",
        "sketchbook brand list",
        "sketchbook brand use ocean",
        "sketchbook brand build"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true,
      "subcommands": [
        {
          "name": "add",
          "usage": "sketchbook brand add <name>",
          "summary": "Add a brand file from the current brand or another brand.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook brand add ocean --from current"
          ]
        },
        {
          "name": "list",
          "usage": "sketchbook brand list",
          "summary": "List available and active brands.",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook brand list"
          ]
        },
        {
          "name": "use",
          "usage": "sketchbook brand use <name>",
          "summary": "Switch the active brand.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook brand use ocean"
          ]
        },
        {
          "name": "build",
          "usage": "sketchbook brand build",
          "summary": "Build brand CSS outputs.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook brand build"
          ]
        }
      ]
    },
    {
      "name": "icons",
      "group": "design",
      "summary": "List the icons in your project or add icons from Lucide.",
      "usage": "sketchbook icons [action] [names...] [--category <category>] [--dry-run] [--json]",
      "args": [
        {
          "name": "action",
          "required": false,
          "description": "list (default) | add | remove"
        },
        {
          "name": "names",
          "required": false,
          "variadic": true,
          "description": "Lucide icon names, e.g. chevron-down check"
        }
      ],
      "options": {
        "category": {
          "type": "string",
          "description": "add: group in the design file (action, navigation, feedback, content, ...)",
          "value": "category"
        }
      },
      "examples": [
        "sketchbook icons list",
        "sketchbook icons add chevron-down check --category navigation",
        "sketchbook icons remove star"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true,
      "subcommands": [
        {
          "name": "list",
          "usage": "sketchbook icons list",
          "summary": "List the icons selected in your project.",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook icons list"
          ]
        },
        {
          "name": "add",
          "usage": "sketchbook icons add <name...>",
          "summary": "Add icons from Lucide. Needs the lucide-static package in the project: npm install --save-dev lucide-static.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook icons add chevron-down check --category navigation"
          ]
        },
        {
          "name": "remove",
          "usage": "sketchbook icons remove <name...>",
          "summary": "Remove icons from the selected set.",
          "mutates": true,
          "risk": "delete",
          "examples": [
            "sketchbook icons remove star"
          ]
        }
      ]
    },
    {
      "name": "api",
      "group": "components",
      "summary": "Look up component property, event, and state names in the shared API vocabulary.",
      "usage": "sketchbook api [action] [name] [--json]",
      "args": [
        {
          "name": "action",
          "required": false,
          "description": "list (default), check, explain, figma, or practices"
        },
        {
          "name": "name",
          "required": false,
          "description": "list: a component; explain: a prop, content or state name; practices: an aspect"
        }
      ],
      "options": {},
      "examples": [
        "sketchbook api list",
        "sketchbook api list button",
        "sketchbook api check",
        "sketchbook api explain selected"
      ],
      "mutates": false,
      "risk": "read",
      "subcommands": [
        {
          "name": "list",
          "usage": "sketchbook api list",
          "summary": "List every registered prop, event, and state name with its status.",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook api list",
            "sketchbook api list button"
          ]
        },
        {
          "name": "check",
          "usage": "sketchbook api check",
          "summary": "Report unregistered or unmapped names across every contract (exit 1 when found).",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook api check"
          ]
        },
        {
          "name": "explain",
          "usage": "sketchbook api explain",
          "summary": "Explain one prop, content, or state name and where contracts use it.",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook api explain selected"
          ]
        },
        {
          "name": "figma",
          "usage": "sketchbook api figma",
          "summary": "Show the axes and properties drawn for one component in the design file.",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook api figma button"
          ]
        },
        {
          "name": "practices",
          "usage": "sketchbook api practices",
          "summary": "Show the adopted Figma practices and why one option was adopted per aspect.",
          "mutates": false,
          "risk": "read",
          "examples": [
            "sketchbook api practices density"
          ]
        }
      ]
    },
    {
      "name": "audit-css",
      "group": "tokens",
      "summary": "Inspect an existing stylesheet to find recurring values and draft foundation choices.",
      "usage": "sketchbook audit-css <paths...> [--dry-run] [--json]",
      "args": [
        {
          "name": "paths",
          "required": true,
          "variadic": true,
          "description": "CSS/SCSS files, folders or globs (quote globs), relative to the project"
        }
      ],
      "options": {},
      "examples": [
        "sketchbook audit-css ../product/src",
        "sketchbook audit-css \"app/**/*.css\" --json"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true,
      "project": false
    },
    {
      "name": "audit-page",
      "group": "quality",
      "summary": "Check a page for a level-one heading and a main landmark. This checks page structure only.",
      "usage": "sketchbook audit-page <file> [--json]",
      "args": [
        {
          "name": "file",
          "required": true,
          "description": "HTML file to check, relative to the current project"
        }
      ],
      "options": {},
      "examples": [
        "sketchbook audit-page preview.html",
        "sketchbook audit-page preview.html --json"
      ],
      "mutates": false,
      "risk": "read"
    },
    {
      "name": "audit-decisions",
      "group": "quality",
      "summary": "Compare settled decisions with a trusted earlier copy or Git revision. Run sketchbook check to validate the log.",
      "usage": "sketchbook audit-decisions [baseline] [--git-ref <ref>] [--json]",
      "args": [
        {
          "name": "baseline",
          "required": false,
          "description": "Path to a trusted earlier copy of spec/decisions/DECISIONS.md"
        }
      ],
      "options": {
        "git-ref": {
          "type": "string",
          "description": "Compare against the committed log at this Git revision (for example HEAD)",
          "value": "ref"
        }
      },
      "examples": [
        "sketchbook audit-decisions ../decisions-before.md",
        "sketchbook audit-decisions --git-ref HEAD --json"
      ],
      "mutates": false,
      "risk": "read"
    },
    {
      "name": "measure",
      "group": "quality",
      "summary": "Render a page in Chromium and report what it shows: type styles, colors and their roles, contrast against the real background, spacing, near-miss edges, sideways overflow and what causes it, fonts that fail to load, and motion. Writes files only with --shots or --propose.",
      "usage": "sketchbook measure <target> [--width <<px,...>>] [--theme <<light,dark>>] [--shots <<dir>>] [--propose] [--dry-run] [--json]",
      "args": [
        {
          "name": "target",
          "required": true,
          "description": "An http(s) URL or an HTML file, relative to the current folder"
        }
      ],
      "options": {
        "width": {
          "type": "string",
          "description": "Viewport widths to render (default 390,1440)",
          "value": "<px,...>"
        },
        "theme": {
          "type": "string",
          "description": "Color schemes to emulate (default light,dark)",
          "value": "<light,dark>"
        },
        "shots": {
          "type": "string",
          "description": "Also save a full-page screenshot per width and theme into this folder",
          "value": "<dir>"
        },
        "propose": {
          "type": "boolean",
          "description": "Also write generated/import/reference.proposal.json: the reference's values as candidate foundations (nothing is applied)"
        }
      },
      "examples": [
        "sketchbook measure preview.html",
        "sketchbook measure https://example.com --width 1440 --theme light --json",
        "sketchbook measure https://example.com --propose"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true,
      "project": false
    },
    {
      "name": "evidence",
      "group": "quality",
      "summary": "Record a component’s behavior spec failing (red) and passing (green) with the same test setup. Stub reports which tests pass without the element. Ready requires current green evidence and clean component checks. A test setup failure records nothing.",
      "usage": "sketchbook evidence <step> <Component Name...> [--dry-run] [--json]",
      "args": [
        {
          "name": "step",
          "required": true,
          "description": "red | green | stub | ready"
        },
        {
          "name": "Component Name",
          "required": true,
          "variadic": true,
          "description": "Component whose contract names realizations.web.spec"
        }
      ],
      "options": {},
      "examples": [
        "sketchbook evidence red banner",
        "sketchbook evidence green banner --json",
        "sketchbook evidence stub switch",
        "sketchbook evidence ready banner"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true,
      "subcommands": [
        {
          "name": "red",
          "usage": "sketchbook evidence red <component>",
          "summary": "Run the behavior spec against the approved plan and record the failing run as red (test-first).",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook evidence red banner"
          ]
        },
        {
          "name": "green",
          "usage": "sketchbook evidence green <component>",
          "summary": "Run the same behavior spec against the implementation and record the passing run as green.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook evidence green banner --json"
          ]
        },
        {
          "name": "stub",
          "usage": "sketchbook evidence stub <component>",
          "summary": "Run the spec with the element stubbed out and record which tests still pass without it.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook evidence stub switch"
          ]
        },
        {
          "name": "ready",
          "usage": "sketchbook evidence ready <component>",
          "summary": "Run the done-gate checks (C1–C5, A1, R1, S1) and set the plan stage to ready when they pass.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook evidence ready banner"
          ]
        }
      ]
    },
    {
      "name": "sync",
      "group": "design",
      "summary": "Prepare scripts to update or verify your Figma file. Record sync progress after you run the scripts. Use verify to compare a read-back with the spec, stamp to record a push or stage, and realize to write design realizations.",
      "usage": "sketchbook sync [what] [names...] [--verify] [--full] [--detail <combination>] [--url <http://localhost:6006>] [--ingest <file.json>] [--dry-run] [--json]",
      "args": [
        {
          "name": "what",
          "required": false,
          "description": "a target: tokens, pages, brand, guide, foundations, icons, library, describe, verify-library, layout, theme-matrix, components, patterns; or a phase: verify, stamp, progress, realize, compare"
        },
        {
          "name": "names",
          "required": false,
          "variadic": true,
          "description": "After \"stamp\": tokens|foundations|components, or library|doc|checked|note|clear, then component names (clear takes names only, and removes the note and its fix flag without changing the stage); after \"library\" or \"describe\": the components (describe defaults to every drawn one); after \"components\": one batch id of spec/design-docs.json; after \"realize\" or \"verify-library --ingest\": the components (default every drawn one)"
        }
      ],
      "options": {
        "verify": {
          "type": "boolean",
          "description": "Same as \"sync verify\""
        },
        "full": {
          "type": "boolean",
          "description": "With tokens: write every variable, not only what changed since the last stamp"
        },
        "detail": {
          "type": "string",
          "description": "With verify: also return that combination's values (e.g. \"Dark | Round | Compact\") so --ingest names each differing variable. With library: the variant (e.g. \"Variant=Primary, Size=Medium, State=Rest, Disabled=False\") whose node-by-node bindings its verify script lists when they differ",
          "value": "combination"
        },
        "url": {
          "type": "string",
          "description": "With compare: the running Storybook to render the pattern states from (default http://localhost:6006)",
          "value": "http://localhost:6006"
        },
        "ingest": {
          "type": "string",
          "description": "With compare: the folder holding what each compare-<id>.js returned (<id>.fg.json); writes docs/design-docs/parity.md. With verify: compare the JSON that verify.js returned with the spec per theme combination and write generated/design/verify.json (read by check D1). With verify-library: record what verify-all.js returned per set in generated/design/library-verify.json (read by sync realize and check D4)",
          "value": "file.json"
        }
      },
      "examples": [
        "sketchbook sync tokens",
        "sketchbook sync verify",
        "sketchbook sync verify --ingest figma-verify.json",
        "sketchbook sync stamp tokens",
        "sketchbook sync stamp library button",
        "sketchbook sync compare settings --url http://localhost:6006",
        "sketchbook sync compare --ingest generated/design/compare"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true,
      "subcommands": [
        {
          "name": "tokens",
          "usage": "sketchbook sync tokens",
          "summary": "Prepare the use_figma script that pushes the semantic and foundation tokens to the Figma file.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync tokens"
          ]
        },
        {
          "name": "pages",
          "usage": "sketchbook sync pages",
          "summary": "Prepare the script that creates and orders the documentation pages in the Figma file.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync pages"
          ]
        },
        {
          "name": "brand",
          "usage": "sketchbook sync brand",
          "summary": "Prepare the script that renders the brand page (color, type, icons).",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync brand"
          ]
        },
        {
          "name": "guide",
          "usage": "sketchbook sync guide",
          "summary": "Prepare the script that renders the guide pages from docs/design-docs.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync guide"
          ]
        },
        {
          "name": "foundations",
          "usage": "sketchbook sync foundations",
          "summary": "Prepare the scripts that create foundation variable styles in the Figma file.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync foundations"
          ]
        },
        {
          "name": "icons",
          "usage": "sketchbook sync icons",
          "summary": "Prepare the scripts that render the selected Lucide icons as components.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync icons"
          ]
        },
        {
          "name": "library",
          "usage": "sketchbook sync library [components...]",
          "summary": "Prepare the scripts that draw the component variants from the registry.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync library"
          ]
        },
        {
          "name": "describe",
          "usage": "sketchbook sync describe [components...]",
          "summary": "Prepare the scripts that write each component’s anatomy and description into the Figma file.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync describe"
          ]
        },
        {
          "name": "verify-library",
          "usage": "sketchbook sync verify-library",
          "summary": "Prepare the verify-all script that reads the drawn library back for the realize gate.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync verify-library"
          ]
        },
        {
          "name": "layout",
          "usage": "sketchbook sync layout",
          "summary": "Prepare the script that lays out the drawn components on their pages.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync layout"
          ]
        },
        {
          "name": "theme-matrix",
          "usage": "sketchbook sync theme-matrix",
          "summary": "Prepare the scripts that render the theme matrix per component.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync theme-matrix"
          ]
        },
        {
          "name": "components",
          "usage": "sketchbook sync components <batch>",
          "summary": "Prepare the scripts that draw the design-doc batches of components.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync components"
          ]
        },
        {
          "name": "patterns",
          "usage": "sketchbook sync patterns",
          "summary": "Prepare the scripts that render the pattern (kit) screens.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync patterns"
          ]
        },
        {
          "name": "verify",
          "usage": "sketchbook sync verify --ingest <file.json>",
          "summary": "Compare a verify read-back with the spec per theme combination and write generated/design/verify.json (check D1).",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync verify --ingest figma-verify.json"
          ]
        },
        {
          "name": "stamp",
          "usage": "sketchbook sync stamp tokens|foundations|components <names> | library|doc|checked|note|clear <names>",
          "summary": "Record what the agent pushed to the Figma file, or component stages, checks, and fix notes.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync stamp tokens",
            "sketchbook sync stamp library button",
            "sketchbook sync stamp note button \"label color\""
          ]
        },
        {
          "name": "progress",
          "usage": "sketchbook sync progress",
          "summary": "Write the parity progress view from the recorded sync stages.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync progress"
          ]
        },
        {
          "name": "realize",
          "usage": "sketchbook sync realize [components...]",
          "summary": "Write design realizations from the library verify read-back (check D4 reads the result).",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync realize"
          ]
        },
        {
          "name": "compare",
          "usage": "sketchbook sync compare [patterns] [--url <storybook>] | --ingest <dir>",
          "summary": "Render pattern states from Storybook and compare digests; with --ingest, write docs/design-docs/parity.md.",
          "mutates": true,
          "risk": "write",
          "examples": [
            "sketchbook sync compare settings --url http://localhost:6006",
            "sketchbook sync compare --ingest generated/design/compare"
          ]
        }
      ]
    },
    {
      "name": "docs",
      "group": "design",
      "summary": "Read a component or kit’s variants, tokens, and accessibility guidance. Use --json for the design blueprint.",
      "usage": "sketchbook docs <name> [--json]",
      "args": [
        {
          "name": "name",
          "required": true,
          "description": "A component folder name (spec/components) or a pattern id (src/patterns)"
        }
      ],
      "options": {},
      "examples": [
        "sketchbook docs button",
        "sketchbook docs field --json",
        "sketchbook docs sign-in"
      ],
      "mutates": false,
      "risk": "read"
    },
    {
      "name": "check",
      "group": "quality",
      "summary": "Check that your sources and outputs agree. Exit 0 means pass, 1 means a failure, and 2 means pass with flagged overrides.",
      "usage": "sketchbook check [--only <T1,T6>] [--fix] [--verbose] [--maintainer] [--json]",
      "args": [],
      "options": {
        "only": {
          "type": "string",
          "description": "Run one comma-separated list of check IDs; invalid IDs and repeated --only options fail before any checks or fixes run",
          "value": "T1,T6"
        },
        "fix": {
          "type": "boolean",
          "description": "Rebuild generated outputs first (the only automatic fix)"
        },
        "verbose": {
          "type": "boolean",
          "description": "List every check, not only failures and warnings"
        },
        "maintainer": {
          "type": "boolean",
          "description": "Also require the Storybook and docs site builds to be current (O1) and that every shipped component is documented in every output (M1); maintainers only"
        }
      },
      "examples": [
        "sketchbook check",
        "sketchbook check --only T6",
        "sketchbook check --maintainer",
        "sketchbook check --json"
      ],
      "mutates": false,
      "risk": "read"
    },
    {
      "name": "selftest",
      "group": "quality",
      "summary": "Run the harness test suite to verify the tools that build and check your project.",
      "usage": "sketchbook selftest [--json]",
      "args": [],
      "options": {},
      "examples": [
        "sketchbook selftest"
      ],
      "mutates": false,
      "risk": "read"
    },
    {
      "name": "explain",
      "group": "quality",
      "summary": "Trace a token to its source, find a component’s files, or look up a decision.",
      "usage": "sketchbook explain <thing...> [--json]",
      "args": [
        {
          "name": "thing",
          "required": true,
          "variadic": true,
          "description": "Token path, --css-var, component name, tag, SB-NNNN or free text"
        }
      ],
      "options": {},
      "examples": [
        "sketchbook explain color.primary",
        "sketchbook explain --sb-color-primary",
        "sketchbook explain button",
        "sketchbook explain SB-0024"
      ],
      "mutates": false,
      "risk": "read"
    },
    {
      "name": "examples",
      "group": "components",
      "summary": "Write default preview examples into component contracts that do not already declare them. Existing examples are kept.",
      "usage": "sketchbook examples [component...] [--dry-run] [--json]",
      "args": [
        {
          "name": "component",
          "required": false,
          "variadic": true,
          "description": "Optional component folder names, for example button or date-input"
        }
      ],
      "options": {},
      "examples": [
        "sketchbook examples --dry-run",
        "sketchbook examples button",
        "sketchbook examples"
      ],
      "mutates": true,
      "risk": "write",
      "dryRun": true
    },
    {
      "name": "help",
      "group": "meta",
      "summary": "Find a command or look up its usage, options, and examples.",
      "usage": "sketchbook help [command] [subcommand] [--json]",
      "args": [
        {
          "name": "command",
          "required": false,
          "description": "A command name"
        },
        {
          "name": "subcommand",
          "required": false,
          "description": "A subcommand name"
        }
      ],
      "options": {},
      "examples": [
        "sketchbook help",
        "sketchbook help init"
      ],
      "mutates": false,
      "risk": "read",
      "project": false
    },
    {
      "name": "version",
      "group": "meta",
      "summary": "Print the installed Sketchbook CLI version.",
      "usage": "sketchbook version [--json]",
      "args": [],
      "options": {},
      "examples": [
        "sketchbook --version",
        "sketchbook -v",
        "sketchbook version"
      ],
      "mutates": false,
      "risk": "read",
      "project": false
    },
    {
      "name": "capabilities",
      "group": "meta",
      "summary": "List the engine version, automation protocol, and a structured manifest of every command.",
      "usage": "sketchbook capabilities [--json]",
      "args": [],
      "options": {},
      "examples": [
        "sketchbook capabilities",
        "sketchbook capabilities --json"
      ],
      "mutates": false,
      "risk": "read",
      "project": false
    }
  ]
};
