# Rule: the spec is the source

Edit the sources (`brand.config.json`, `spec/tokens/semantic/*`, contracts); never the generated outputs (`generated/**`, `spec/tokens/foundation/*`, `src/index.ts`, `*.styles.ts`). G1 fails when an output no longer matches a fresh rebuild, and a foundation hand edit fails G1 until `sketchbook tokens rebuild` records it as a flagged override (check then exits 2).

- Component CSS uses only its own component token variables and private `--_*` properties (T4). A literal value needs a `/* sketchbook-allow-literal: <reason> */` comment on the line before (T5 reports it as a warning).
- Never change an accepted decision in `spec/decisions/DECISIONS.md` (the guard hook blocks it; X1 checks the records). Propose a new decision that supersedes it.
