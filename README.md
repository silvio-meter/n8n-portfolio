# n8n Portfolio

Five production-grade n8n workflows built for real small-business operations, Customer Success and AI evaluation, plus a shared global error handler. Every workflow was built, unit-tested and live-tested on a real n8n instance with Google Sheets and Gmail.

Hrvatska verzija: [README.hr.md](README.hr.md)

## Workflows

| # | Workflow | Problem solved | Key technical patterns | Cost and safety |
|---|---|---|---|---|
| 01 | [Lead intake and qualification](01-logosom-lead-intake/) | Website form leads get lost or answered late | Webhook intake, validation, honeypot and spam scoring, lead scoring, Sheets upsert, owner alert | No AI cost, no auto-reply to leads |
| 02 | [Client onboarding](02-client-onboarding/) | Won clients need a consistent onboarding checklist | Lead to client conversion, task generation per package, idempotent upserts, overdue tracking | No AI cost, drafts only, owner digest |
| 03 | [AI eval harness](03-ai-eval-harness/) | Choosing an LLM by gut feeling instead of data | Rubric from Sheets, 3 candidate models, deterministic rule checks in code, blind LLM judge, weighted scoring, run log | Hard max_cases cost cap, manual trigger only |
| 04 | [3D print orders and print queue](04-lume-orders-print-queue/) | Small 3D print shop tracking orders, pricing and print time by hand | Order validation, price, shipping and filament calculation, deduplicated queue, daily print digest | No AI cost, customer emails are Gmail drafts only |
| 05 | [Job-ad radar](05-job-ad-radar/) | Manually checking job boards every morning | 3 public job APIs, fault-tolerant fetch, keyword, location and salary filters, dedup, capped digest | No AI cost, max 8 links per email, sends only to the owner, silent when nothing is new |

The shared error handler lives in [01-logosom-lead-intake/error-workflow.json](01-logosom-lead-intake/error-workflow.json) and is used by all five workflows.

## Workflow Previews

### [01. Lead intake and qualification](01-logosom-lead-intake/)
![01. Lead intake and qualification](docs/screenshots/01-logosom-lead-intake.png)

### [02. Client onboarding](02-client-onboarding/)
![02. Client onboarding](docs/screenshots/02-client-onboarding.png)

### [03. AI eval harness (LLM-as-a-Judge)](03-ai-eval-harness/)
![03. AI eval harness (LLM-as-a-Judge)](docs/screenshots/03-ai-eval-harness.png)

### [04. 3D print orders and print queue](04-lume-orders-print-queue/)
![04. 3D print orders and print queue](docs/screenshots/04-lume-orders-print-queue.png)

### [05. Job-ad radar](05-job-ad-radar/)
![05. Job-ad radar](docs/screenshots/05-job-ad-radar.png)

## Engineering standards

- **Deterministic validation**: inputs are checked in code before anything is written or sent.
- **Idempotent upserts**: re-running a workflow never creates duplicate rows, tasks or drafts.
- **Zero auto-sending to external people**: customers, leads and employers never get an automatic email. Outgoing messages are Gmail drafts for a human to review; only the owner receives automatic summaries.
- **Strict AI cost caps**: only the eval harness calls an LLM, with a hard limit on test cases per run.
- **Global error handling**: every workflow is linked to a shared error workflow that alerts the owner.
- **Automated tests**: core logic is covered by unit tests and each workflow ships with test data.

## Quickstart

1. In n8n, open **Workflows > Import from File** and choose a `workflow.json`. Import `01-logosom-lead-intake/error-workflow.json` first if you want the shared error handler.
2. Create credentials for Google Sheets, Gmail and (for workflow 03) xAI, then select them in the nodes that show `YOUR_..._CREDENTIAL_ID`.
3. Create a Google Sheet with one tab per CSV in the workflow folder (`test-data/*.csv` or `sheet-template*.csv`), using the CSV header row as columns.
4. Replace `YOUR_SPREADSHEET_ID` and `owner@example.com` in the settings node with your own values, and set `YOUR_ERROR_WORKFLOW_ID` in workflow settings.
5. Run the manual trigger first with the test data, check the sheet and your inbox, and only then activate any schedule.

Each folder has its own README.md (English) and README.hr.md (Croatian) with details.

## License

[MIT](LICENSE)
