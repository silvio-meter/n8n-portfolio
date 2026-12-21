# n8n Portfolio

[![Validate](https://github.com/silvio-meter/n8n-portfolio/actions/workflows/validate.yml/badge.svg)](https://github.com/silvio-meter/n8n-portfolio/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Workflows: 8](https://img.shields.io/badge/Workflows-13-2ea44f)
![n8n](https://img.shields.io/badge/n8n-EA4B71?logo=n8n&logoColor=white)

Thirteen production-grade n8n workflows built for real small-business operations, Customer Success, sales operations and AI evaluation, plus a shared global error handler. Workflows 01 to 05 were built, unit-tested and live-tested on a real n8n instance with Google Sheets and Gmail. Workflows 06 to 13 ship with test data and curl test scenarios.

Hrvatska verzija: [README.hr.md](README.hr.md)

## Workflows

| # | Workflow | Problem solved | Key technical patterns | Cost and safety |
|---|---|---|---|---|
| 01 | [Lead intake and qualification](01-logosom-lead-intake/) | Website form leads get lost or answered late | Webhook intake, validation, honeypot and spam scoring, lead scoring, Sheets upsert, owner alert | No AI cost, no auto-reply to leads |
| 02 | [Client onboarding](02-client-onboarding/) | Won clients need a consistent onboarding checklist | Lead to client conversion, task generation per package, idempotent upserts, overdue tracking | No AI cost, drafts only, owner digest |
| 03 | [AI eval harness](03-ai-eval-harness/) | Choosing an LLM by gut feeling instead of data | Rubric from Sheets, 3 candidate models, deterministic rule checks in code, blind LLM judge, weighted scoring, run log | Hard max_cases cost cap, manual trigger only |
| 04 | [3D print orders and print queue](04-lume-orders-print-queue/) | Small 3D print shop tracking orders, pricing and print time by hand | Order validation, price, shipping and filament calculation, deduplicated queue, daily print digest | No AI cost, customer emails are Gmail drafts only |
| 05 | [Job-ad radar](05-job-ad-radar/) | Manually checking job boards every morning | 3 public job APIs, fault-tolerant fetch, keyword, location and salary filters, dedup, capped digest | No AI cost, max 8 links per email, sends only to the owner, silent when nothing is new |
| 06 | [RAG knowledge base and support ticket assistant](06-rag-support-assistant/) | Support teams answer the same questions by hand and miss documented answers | n8n, Supabase pgvector retrieval, grounded answer drafting with citations, confidence threshold, Slack escalation | Replies are Gmail drafts only, low confidence goes to a human |
| 07 | [B2B CRM lead enrichment, ICP scoring and routing](07-b2b-crm-lead-enrichment/) | Sales spends time on poor-fit leads and enriches CRM records by hand | Webhook intake, honeypot, dedup by lead key, website signals, LLM ICP scoring with strict JSON and rule caps, HubSpot upsert, Google Sheets log, tier routing | Deterministic fallback without LLM, Slack brief and Gmail drafts only, nothing sent to leads |
| 08 | [Meeting-to-action and client follow-up pipeline](08-meeting-to-action-followup/) | Decisions and action items from meetings get lost | Transcript intake, dedup by meeting key, LLM extraction with strict JSON, Notion pages and tasks, Google Sheets log, Slack summary with risk escalation | Deterministic fallback without LLM, client follow-ups are Gmail drafts only |
| 09 | [Quote follow-up and pipeline automation](09-quote-followup-pipeline/) | Sent quotes are forgotten and never followed up | Webhook and Gmail label intake, dedup, reply detection every 2 hours, Day 3, 7 and 14 reminders, high-value alerts, annual renewal tracking, owner morning digest (38 nodes) | No AI cost, reminders are Gmail drafts only |
| 10 | [Google reviews & direct owner feedback](10-google-reviews-shield/) | Service businesses struggle to collect honest Google reviews consistently and miss direct client feedback | Daily schedule and job-done webhook, 90-day dedup, ZEK 1-click opt-out, equal Google Review invite (no review gating), separate optional direct feedback form with owner alert & Gmail draft reply, 1x reminder, weekly digest (46 nodes) | Google Maps UGC & GDPR/ZEK compliant, zero AI cost, replies are Gmail drafts only |
| 11 | [Real estate inquiry router](11-real-estate-inquiry-router/) | Real estate agencies answer portal inquiries late and lose buyers | 3 intake webhooks (Njuskalo, Index, web form), normalization, dedup, matching of the 3 most similar active listings, sold-listing fallback, Cal.com viewing link, agent alert, manual review branch, Error Trigger (32 nodes) | No AI cost, unclear inquiries go to a human |
| 12 | [Weekly owner KPI digest](12-weekly-owner-digest/) | Small business owners never open dashboards and miss warning signs | Monday 08:00 schedule and 1-click demo, 3 parallel sources, 6 KPIs with week-over-week change and red flags, HR/EN and EUR/USD, HTML email, Slack or WhatsApp summary, archive, Error Trigger (27 nodes) | No AI cost, sends only to the owner |
| 13 | [B2B lead enrichment, ICP scoring and HubSpot/Pipedrive sync](13-b2b-lead-enrichment-crm/) | Inbound B2B leads arrive incomplete and are routed by hand | Webhook intake (Typeform, Tally, Calendly, Webflow) and mock demo, disposable and personal domain filtering, Apollo or Clearbit enrichment with fallback, 0 to 100 ICP score, deduplicated HubSpot or Pipedrive upsert, Slack Block Kit hot-lead alert, audit log, Error Trigger (42 nodes) | Graceful fallback without enrichment, nothing sent to leads |

The shared error handler lives in [01-logosom-lead-intake/error-workflow.json](01-logosom-lead-intake/error-workflow.json) and can be linked to every workflow.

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

### [06. RAG knowledge base and support ticket assistant](06-rag-support-assistant/)
![06. RAG knowledge base and support ticket assistant](docs/screenshots/06-rag-support-assistant.png)

### [07. B2B CRM lead enrichment, ICP scoring and routing](07-b2b-crm-lead-enrichment/)
![07. B2B CRM lead enrichment, ICP scoring and routing](docs/screenshots/07-b2b-crm-lead-enrichment.png)

### [08. Meeting-to-action and client follow-up pipeline](08-meeting-to-action-followup/)
![08. Meeting-to-action and client follow-up pipeline](docs/screenshots/08-meeting-to-action-followup.png)

### [09. Quote follow-up and pipeline automation](09-quote-followup-pipeline/)
![09. Quote follow-up and pipeline automation](docs/screenshots/09-quote-followup-pipeline.png)

### [10. Google reviews & direct owner feedback](10-google-reviews-shield/)
![10. Google reviews & direct owner feedback](docs/screenshots/10-google-reviews-shield.png)

### [11. Real estate inquiry router](11-real-estate-inquiry-router/)
![11. Real estate inquiry router](docs/screenshots/11-real-estate-inquiry-router.png)

### [12. Weekly owner KPI digest](12-weekly-owner-digest/)
![12. Weekly owner KPI digest](docs/screenshots/12-weekly-owner-digest.png)

### [13. B2B lead enrichment, ICP scoring and HubSpot/Pipedrive sync](13-b2b-lead-enrichment-crm/)
![13. B2B lead enrichment, ICP scoring and HubSpot/Pipedrive sync](docs/screenshots/13-b2b-lead-enrichment-crm.png)

## Engineering standards

- **Deterministic validation**: inputs are checked in code before anything is written or sent.
- **Idempotent upserts**: re-running a workflow never creates duplicate rows, tasks or drafts.
- **Zero auto-sending to external people**: customers, leads and employers never get an automatic email. Outgoing messages are Gmail drafts for a human to review; only the owner receives automatic summaries.
- **Controlled AI cost**: LLM calls are limited to the workflows that need them (03, 06, 07, 08), with hard caps or deterministic fallbacks.
- **Global error handling**: every workflow is linked to a shared error workflow that alerts the owner.
- **Automated tests**: core logic is covered by unit tests and each workflow ships with test data.

## Quickstart

1. In n8n, open **Workflows > Import from File** and choose a `workflow.json`. Import `01-logosom-lead-intake/error-workflow.json` first if you want the shared error handler.
2. Create credentials for Google Sheets, Gmail and the services each workflow uses (an LLM provider for 03, 06, 07 and 08, Supabase for 06, HubSpot for 07, Notion for 08, Slack for 06 to 08), then select them in the nodes that show `YOUR_..._CREDENTIAL_ID`.
3. Create a Google Sheet with one tab per CSV in the workflow folder (`test-data/*.csv` or `sheet-template*.csv`), using the CSV header row as columns.
4. Replace `YOUR_SPREADSHEET_ID` and `owner@example.com` in the settings node with your own values, and set `YOUR_ERROR_WORKFLOW_ID` in workflow settings.
5. Run the manual trigger first with the test data, check the sheet and your inbox, and only then activate any schedule.

Each folder has its own README.md (English) and README.hr.md (Croatian) with details.

## Contact / Work With Me

Need custom n8n workflows, RAG pipelines, or CRM automation for your team?

- Studio: [LOGOSOM](https://logosom.hr)
- LinkedIn: [Silvio Meter](https://www.linkedin.com/in/silviometer/)

## License

[MIT](LICENSE)
