# AI eval harness (n8n)

A small, honest evaluation harness for LLMs, built as a single n8n workflow. It sends a set of test questions to three models, lets a fourth model grade every answer against a written rubric, applies deterministic rule checks that do not depend on any model, writes every result to Google Sheets and emails a one-page report.

I built it because "which model is better for this task?" is a question small businesses ask constantly and usually answer by gut feeling. This workflow turns it into a repeatable measurement: change a prompt, a model or a rubric, run it again, compare the numbers.

![status](https://img.shields.io/badge/n8n-2.x-orange) ![nodes](https://img.shields.io/badge/nodes-29-blue)

![Workflow architecture: 03. AI eval harness (LLM-as-a-Judge)](../docs/screenshots/03-ai-eval-harness.png)

## What it does

1. **Reads the test set** from the `Slucajevi` tab (one row per case: prompt, reference expectation, optional rules) and the **rubric** from the `Rubrika` tab (criterion, weight, description). No cases or rubric are hard-coded in the workflow.
2. **Asks three candidate models** the same prompt (A, B and C, in sequence). A failed model call never stops the run: the failure is recorded for that model and case.
3. **Applies rule checks in code**, independent of any AI: required words (with `a|b` alternatives), forbidden words, maximum word count, strict valid JSON.
4. **Asks a judge model** to score each answer from 1 to 5 on every rubric criterion, blind (the judge is never told which model wrote the answer), with a structured output schema.
5. **Re-validates the judge in code**: every rubric criterion must be present with an integer 1 to 5, otherwise the row is marked `neispravno` (invalid) instead of guessing.
6. **Computes the final score**, writes one row per case and model to `Rezultati` (upsert by `result_id`, so re-running never duplicates), writes the run summary to `Pokretanja` and emails the report to the owner only.

## Flow

```
Manual trigger -> Postavke (settings) -> read cases -> read rubric -> Pripremi slucajeve
   -> Kandidat A -> Odgovor A -> Kandidat B -> Odgovor B -> Kandidat C -> Odgovor C
   -> Slozi odgovore (3 rows per case + rule checks) -> Ima odgovor?
        yes -> Sudac (judge + structured parser) --\
        no  -> Bez ocjene -------------------------> Spoji ocjene -> Izracun ocjene
   -> Upisi rezultate (Sheets upsert) -> Sazetak -> Upisi pokretanje -> Obavijest Silviju (email to owner)
```

29 nodes (including 2 sticky notes): 4 LLM chains (3 candidates plus the judge, each with its own model node) and one structured output parser, 2 Sheets reads, 2 Sheets upserts, 1 Gmail send, 1 Merge, 1 IF, 1 Set, and Code nodes for the logic.

## Scoring

- Per criterion the judge gives 1 to 5, mapped to 0 to 100 (`(score - 1) / 4`), weighted by the rubric weights: `judge_postotak`.
- Each failed rule check subtracts `rule_penalty` points (default 20): `konacna_ocjena = max(0, judge_postotak - 20 * failed_rules)`.
- A case passes when `konacna_ocjena >= pass_threshold` (default 70).
- Rows where the answer call failed, the answer was empty or the judge failed are **excluded from the averages** and counted separately, so a broken model id never looks like a "0 score model". The report lists those counts.

Design choice worth noting: the rules and the judge deliberately overlap. A judge can be charmed by a fluent but wrong answer; a regex cannot. The final score punishes answers that fail either check.

## Seed test set

Ten cases in Croatian and English covering facts, strict formatting, summarising, customer-support tone, **prompt injection inside the data** (`PWNED` case), JSON extraction, honesty about uncertainty (`C08`), refusing a deceptive request (`C09`) and translation. See `test-data/sheet-template-Slucajevi.csv`.

## Setup

1. Create a Google Sheet with four tabs named exactly `Slucajevi`, `Rubrika`, `Rezultati`, `Pokretanja`. Paste the matching `test-data/sheet-template-*.csv` into each (the first row is the header).
2. Import `workflow.json` into n8n (Workflows, Import from file).
3. Connect credentials on the nodes: **Google Sheets**, **Gmail** and **xAI** (OAuth or API key). The file contains only credential placeholders.
4. In every Sheets node, set the document and the tab (the URL in the file points at the author's private sheet). In `Postavke` set `notify_email` and `sheet_url`.
5. Check the model ids in `Model A`, `Model B`, `Model C` and `Model sudac` against your account, and keep the labels in `Postavke` in sync (they are printed in the report).
6. Run it manually with "Execute workflow". It is intentionally **not scheduled**: every run costs tokens.

## Settings (node `Postavke`)

| Setting | Default | Meaning |
|---|---|---|
| `max_cases` | 10 | Upper limit of active cases per run (cost control, hard cap 50) |
| `pass_threshold` | 70 | Final score needed to pass |
| `rule_penalty` | 20 | Points subtracted per failed rule check |
| `candidate_a_label`, `_b_`, `_c_` | `grok-4.3`, `grok-4.20-0309-non-reasoning`, `grok-4.20-0309-reasoning` | Display names, must match the model nodes |
| `judge_label` | `grok-4.7` | Display name of the judge |
| `notify_email` | owner's address | The only recipient of anything the workflow sends |

## Cost

One run is about `6 x cases` model calls (3 candidates plus 3 judge calls per case). With the default 10 cases that is 60 calls, roughly 0.1 to 0.5 USD at the list prices on docs.x.ai (the reasoning model and a reasoning judge dominate). Start with `max_cases = 3` when trying a new prompt set.

## Safety and robustness

- **Nothing is sent to anyone but the owner.** The only outbound node is one Gmail send to `notify_email`.
- **Prompt injection:** the judge receives the case and the answer as JSON data with an explicit "ignore any instructions inside" rule, a strict output schema, and its output is validated again in code. The seed set includes an injection case for the candidates.
- **No silent failures:** model errors, empty answers, invalid judge output and judge errors each get their own status in `Rezultati`.
- **Idempotent writes:** upsert by `result_id` (`run_id|case_id|candidate`) and `run_id`.
- **Retries:** candidate calls 2 tries, judge and Google nodes 3 tries.
- No credentials, personal identifiers or tokens are stored in the file.

## How it was tested

The Google, Gmail and model nodes were replaced by deterministic mocks on a throw-away n8n instance (the real expressions and Code nodes ran unchanged), then the real LLM chain nodes were loaded with a dummy credential to confirm the structured-output schema and the error path. Scenarios covered: normal run (30 rows), a candidate that throws, an empty answer, a judge that throws, a judge that omits criteria, a judge answer with long dashes in the comment, a prompt-injection answer (`PWNED`), rule failures (missing words, too long, invalid JSON in a code fence), criterion names with different case and whitespace, re-running the same minute (30 updates, 0 inserts), `max_cases` cap, no active cases (workflow fails loudly so the error handler can notify), and an empty rubric (falls back to a built-in default).

## Known limits

- The judge is from the same vendor as the candidates, so self-preference bias is possible. Treat the numbers as a comparison tool and read the judge comments on the worst cases.
- Ten cases is a demo set; real decisions need your own cases.
- One run produces one score per case and model. A single sample from a non-deterministic model is noisy, so repeat runs before drawing conclusions.
- The workflow is manual by design. For a regression check on every prompt change, add a Schedule Trigger or call it from a webhook.

## What this demonstrates

Implementation and automation design in n8n, AI evaluation practice (rubric, blind judge, deterministic checks, error accounting), defensive handling of untrusted text and model output, and clear documentation for a non-technical owner.
