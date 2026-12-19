# B2B CRM Lead Enrichment, ICP Scoring & Routing (n8n + HubSpot + Slack)

A production-oriented B2B Revenue Operations workflow in n8n that validates and deduplicates inbound leads, enriches them with live website signals, scores Ideal Customer Profile (ICP) fit using structured LLM output plus deterministic guardrails, syncs to HubSpot CRM and Google Sheets, and routes priority leads to Slack and human-reviewed Gmail Drafts.

I built this workflow to replace brittle, noisy lead-enrichment zaps with a resilient pipeline: spam and duplicates are stopped before hitting paid APIs, unreachable sites or LLM outages never crash the run, and outreach emails are always saved as Gmail Drafts for human review rather than auto-sent.

![status](https://img.shields.io/badge/n8n-2.x-orange) ![nodes](https://img.shields.io/badge/nodes-35-blue) ![crm](https://img.shields.io/badge/HubSpot-CRM%20v3-ff7a59) ![human-in-the-loop](https://img.shields.io/badge/outreach-Gmail%20Drafts%20Only-16a34a)

![Workflow architecture: 07. B2B CRM Lead Enrichment, ICP Scoring & Routing](../docs/screenshots/07-b2b-crm-lead-enrichment.png)

## What it does

Both the webhook trigger (`POST /b2b-lead-enrichment`) and the manual sample trigger flow through a single central **Settings** node (`min_icp_score = 70`, `priority_score = 85`, `free_email_domains`, `target_regions`, `excluded_domains`, `slack_channel = #sales-leads`, `sheet_url`, `hubspot_base_url`, and `owner_email`).

1. **Validation & Deduplication:** Checks the honeypot field, validates email format, flags personal/free email domains, detects excluded domains, and generates an idempotent `lead_key`. Looks up `lead_key` in Google Sheets (`Enriched_Leads`) and returns HTTP 200 immediately if the lead was already processed, preventing duplicate CRM records and Slack spam.
2. **Resilient Live Website Enrichment:** If the lead has a valid company URL, fetches the homepage with a 10-second timeout and `continueRegularOutput` error handling. Strips HTML safely into plain text and extracts page title, meta description, HTTPS status, mobile viewport tag, tech hints (Next.js, WordPress, HubSpot, Stripe, Shopify, Webflow, Intercom), and contact/demo links.
3. **AI ICP Scoring with Deterministic Guardrails:** Passes the lead and website signals (explicitly fenced as untrusted data to defend against prompt injection) to **xAI Grok** with a **Structured Output Parser** returning strict JSON (`icp_score`, `tier`, `company_summary`, `fit_reasons`, `risk_flags`, `recommended_angle`, `opener_subject`, `opener_body`). A JavaScript guardrail node clamps scores, caps personal-email or unreachable-site leads, strips unverified URLs, enforces `Settings` tier thresholds, and falls back to deterministic rule-based scoring if the LLM errors.
4. **Resilient HubSpot CRM & Sheets Upsert:** Upserts Contact and Company via HubSpot CRM v3 batch upsert endpoints (`continueRegularOutput` so a CRM outage still logs to Google Sheets) and upserts the full enriched record into `Enriched_Leads` by `lead_key`. If either HubSpot or the LLM ran in degraded mode, an internal alert is emailed to `owner@example.com`.
5. **Tiered Routing (Human-in-the-Loop):**
   - **Tier A (`icp_score >= 85`):** Posts a structured brief to `#sales-leads` in Slack + creates a personalized **Gmail Draft** for human review + returns HTTP 200.
   - **Tier B (`icp_score 70 to 84`):** Creates a personalized **Gmail Draft** (no Slack noise) + returns HTTP 200.
   - **Tier C (`icp_score < 70`):** Logged in Sheets as `NURTURE_OR_SKIP` (no Slack message, no Gmail Draft) + returns HTTP 200.

## Safety & reliability design

- **Zero auto-sent outreach:** Lead-facing Gmail nodes strictly use `resource: "draft"` and `operation: "create"`. The only `message: send` node is the internal pipeline-degradation alert addressed to `owner_email` from `Settings`.
- **Prompt-injection defense:** Website HTML and lead notes are serialized as untrusted JSON data, and code-level post-processing strips any URL that does not match the lead's verified company domain.
- **Graceful degradation:** Website timeouts, LLM failures, HubSpot outages, and transient Slack errors all degrade cleanly without dropping lead data from Google Sheets.

## Files in this folder

- `workflow.json`: Importable n8n 2.x workflow (35 nodes: 30 operational nodes + 5 sticky notes).
- `test-data/sheet-template-enriched-leads.csv`: Google Sheets `Enriched_Leads` tab header and 2 realistic demo rows.
- `test-data/test-payloads/`: 4 executable `curl` test scripts:
  - `01-tier-a-saas-lead.sh`: High-fit B2B SaaS lead (Tier A: Slack brief + Gmail Draft).
  - `02-tier-b-mid-fit-lead.sh`: Moderate-fit B2B agency lead (Tier B: Gmail Draft only).
  - `03-tier-c-personal-email-low-fit.sh`: Personal email / low-fit lead (Tier C: capped score, logged as `NURTURE_OR_SKIP`).
  - `04-spam-honeypot.sh`: Bot submission with filled honeypot (dropped immediately with HTTP 200).
- `README.hr.md`: Croatian documentation.

## Setup (5 minutes)

1. Create a Google Sheet with a tab named `Enriched_Leads` and import `test-data/sheet-template-enriched-leads.csv` (or keep only the header row).
2. Import `workflow.json` into n8n 2.x.
3. Connect placeholder credentials in n8n:
   - `YOUR_XAI_CREDENTIAL_ID` (xAI API)
   - `YOUR_HUBSPOT_CREDENTIAL_ID` (HTTP Header Auth: `Authorization: Bearer YOUR_HUBSPOT_PRIVATE_APP_TOKEN`)
   - `YOUR_SLACK_CREDENTIAL_ID` (Slack OAuth2)
   - `YOUR_GOOGLE_SHEETS_CREDENTIAL_ID` (Google Sheets OAuth2)
   - `YOUR_GMAIL_CREDENTIAL_ID` (Gmail OAuth2)
4. Open the **Settings** node and set your `sheet_url`, `slack_channel`, `owner_email`, and ICP thresholds.
5. Click **Manual: Test Sample Lead** to verify end-to-end execution, or run the scripts in `test-data/test-payloads/` against your webhook URL.
