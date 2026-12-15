# Skill evals

These evals check that a judgement skill gives better answers after a change, and not only answers in a neater shape. Skills cannot hold an `evals/` folder (check H3), so the cases live here.

## Layout

```
skill-evals/
  grader.md                       the brief every grader gets
  <skill>/cases/<case>/
    prompt.md                     what the person asks, word for word
    files/                        the material the skill reviews
    assertions.json               format and quality assertions, scored apart
  <skill>/results/<date>-<run>.md one file per iteration
```

## Run an iteration

1. **Snapshot the baseline.** Copy the skill as it was before the change (`git show <base>:harness/templates/agent-catalog/<skill>/...`) into a scratch folder outside the repo, such as `~/Desktop/Extras/sketchbook-test/<skill>-evals/`.
2. **Run each case twice**, once with the baseline and once with the current skill. Use a fresh subagent per run: give it the skill path, the case folder and `prompt.md`, and nothing else. It returns the report as text; you save it as one file per run. Cases marked `"evidence": "measure"` need Chromium, because the run is expected to call `sketchbook measure`.
3. **Grade blind.** Use a fresh grader per report, briefed with `grader.md`, the report and `assertions.json`, but never told which skill version wrote the report.
4. **Record** for each run: format pass rate, quality pass rate, tokens and duration (both from the agent's completion notice), and an empty column for the person's notes.
5. **Read the reports yourself** before trusting the numbers. A grader confirms only what the assertions ask about.

## Rules for assertions

- **Format and quality are scored apart.** Format covers the section labels, the three-finding cap, provenance labels and untouched files. Quality covers whether the real problem was found and whether the verdict was right. A gain in format alone is a gain in format, not a better review.
- **No escape clauses.** "Finds X *or explicitly examines X*" passes a report that names the category and misses the instance. Assert the instance.
- **Plant the thing you assert.** Each quality assertion names a defect or decision that is really in `files/`, with its value, so the grader can check the report against the page.
- **Test both sides of a judgement.** When a skill must decide whether to trust a claim, write one case where the right answer is to trust it and one where it is to challenge it (`brief-claim-a` and `brief-claim-b`). A skill that always agrees, or always pushes back, fails one of them.
- **Freeze the cases.** After a skill change, add a case; do not edit an old case to make the new skill pass it.

## Caveats to write down

Every result file says which skill commit ran, which model, how many runs per case (one run is an anecdote), and anything that changed in the skill after the run.
