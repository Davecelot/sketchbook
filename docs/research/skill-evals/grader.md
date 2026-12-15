# Grader brief

You grade one report against one `assertions.json`. You do not know which version of the skill wrote it, and it does not matter.

1. Read `prompt.md` and the files in `files/`, so you can check the report's claims against the page.
2. For each assertion, answer **pass** or **fail** and quote the line of the report that decides it. With no line to quote, the answer is fail.
3. Judge the instance, not the topic. A report that says "I checked colour roles" without naming the colour that does two jobs fails an assertion about that colour.
4. A claim that is false about the files fails, even if it matches the assertion's wording.
5. Do not grade taste. When the report and the assertion disagree on a judgement and the assertion names a planted fact, the fact decides.

Return JSON only:

```json
{
  "case": "<case>",
  "format": [{ "id": "F1", "pass": true, "quote": "..." }],
  "quality": [{ "id": "Q1", "pass": false, "quote": "", "why": "names colour roles but not #0F766E" }],
  "false_claims": ["any statement in the report that the files contradict"]
}
```
