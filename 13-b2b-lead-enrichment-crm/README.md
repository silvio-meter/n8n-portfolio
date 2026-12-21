# B2B Lead Enrichment, ICP Scoring & CRM Sync (HubSpot / Pipedrive)

![Workflow diagram](../docs/screenshots/13-b2b-lead-enrichment-crm.png)

Production-ready n8n RevOps automation pipeline that captures inbound B2B leads from any form (Typeform, Tally, Calendly, Webflow, WordPress, or generic webhook), enriches corporate contacts via Apollo or Clearbit with graceful fallback, scores every lead with a transparent 0 to 100 ICP rubric, deduplicates and upserts into **HubSpot or Pipedrive**, sends instant Slack hot-lead alerts with a ready-to-send 3-sentence opener, and logs full UTM attribution to Google Sheets.

Built as a self-hosted, client-owned alternative to expensive per-seat enrichment and routing tools.

## ROI: Why B2B Teams Buy This Instead of Clay or HubSpot Pro

| Capability | Clay + Zapier + HubSpot Pro | This n8n Pipeline (Self-Hosted) |
| --- | --- | --- |
| Monthly SaaS cost | $185 to $495/mo (Clay) + $720+/mo (Ops Hub Pro) | $20 to $50/mo (n8n + Apollo API credits) |
| Transparent ICP scoring | Black-box AI or complex formula columns | Deterministic 0 to 100 rubric with itemized breakdown |
| Duplicate protection | Often creates duplicate contacts/deals on repeat submits | Search-before-write upsert + resubmission note logging |
| API failure resilience | Failed enrichment can drop leads silently | Retry (3x) + automatic fallback to form fields |
| Ownership & lock-in | Vendor lock-in, per-seat / credit scaling | 100% client-owned JSON workflow, one-time setup |

**Typical client engagement:** $800 to $2,000 one-time implementation + $150 to $300/mo optional monitoring and ICP tuning.

## Architecture (5-Stage Pipeline)

1. **Stage 1: Intake, Config & Domain Hygiene**
   - Dual entry: Production Webhook (`POST /b2b-lead-intake` with immediate `202 Accepted` response so forms never time out) and a 1-click `Manual Demo Trigger` with built-in sample data.
   - Central `Config` node controls CRM (`hubspot` or `pipedrive`), enrichment provider (`apollo`, `clearbit`, or `mock_demo`), target industries, headcount sweet spot, seniority keywords, score thresholds, Slack channel, and optional LLM opener polish.
   - Normalizes field variants across Typeform, Tally, Calendly, Webflow, WordPress, and flat JSON.
   - Rejects invalid syntax, honeypot traps, and disposable email domains (`mailinator.com`, `tempmail.com`, etc.) before burning any enrichment credits, while still recording them in `Lead_Audit_Log`.

2. **Stage 2: Enrichment & Graceful Fallback**
   - Calls Apollo People/Org Match (or Clearbit) **only** for verified corporate domains.
   - Skips API calls for personal/free emails (`gmail.com`, `outlook.com`, `icloud.com`, etc.) to save credits (`enrichment_status: "skipped_free_email"`).
   - Configured with `retryOnFail` (3 attempts, 1.5s backoff) and `continueRegularOutput`. If Apollo returns a 429 rate limit, 404, or timeout, the pipeline falls back to form-supplied fields (`enrichment_status: "partial_fallback"`) so a lead is never lost.

3. **Stage 3: Deterministic ICP Scoring & 3-Sentence Opener**
   - Transparent 0 to 100 weighted rubric (zero black-box hallucination):
     - **Corporate email domain:** +15 pts
     - **Target industry fit:** +25 pts
     - **Company headcount in ICP sweet spot (default 15 to 500):** +20 pts
     - **Decision-maker title / seniority (VP, Head, Director, Founder, C-suite):** +20 pts
     - **High-intent buying signals in message (budget, timeline, demo, migration, pricing, Q1/Q2, etc.):** +20 pts (2+ signals) or +10 pts (1 signal)
   - Tier classification:
     - **HOT** (`>= 75`): CRM upsert + Deal created + Instant Slack alert with opener
     - **WARM** (`45 to 74`): CRM upsert + Deal created, logged to audit sheet (no noisy Slack ping)
     - **NURTURE** (`< 45`): Contact created/updated only (no deal, no Slack ping)
   - Generates a crisp, zero-buzzword **3-sentence personalized outreach opener** ready for copy-paste, with an optional `enable_llm_opener` flag in `Config`.

4. **Stage 4: Dual-CRM Deduplicated Upsert (HubSpot / Pipedrive)**
   - **HubSpot path:** Search contact by email -> if existing, updates contact properties and logs a timestamped resubmission note (zero duplicate contacts or deals); if new, creates contact and creates a deal for `HOT`/`WARM` leads only.
   - **Pipedrive path:** Search person by email -> if existing, updates person record; if new, creates organization, creates linked person, and creates a deal for `HOT`/`WARM` leads only.

5. **Stage 5: Hot-Lead Slack Alert, Audit Log & Error Handler**
   - Posts a structured Slack Block Kit alert for `HOT` leads showing name, role, company, headcount, itemized ICP score breakdown, direct CRM record link, and copy-paste 3-sentence opener so sales replies in under 5 minutes.
   - Appends every processed lead (`HOT`, `WARM`, `NURTURE`, `SKIPPED`) to Google Sheets `Lead_Audit_Log` for clean marketing and UTM attribution.
   - Dedicated `Error Trigger` catches unexpected runtime failures and posts structured alerts with `Europe/Zagreb` and UTC timestamps.

## Setup Guide (15 Minutes)

1. **Import Workflow:** Import `workflow.json` into n8n (v1.50+ recommended).
2. **Configure `Config` Node:**
   - Set `crm_provider` to `hubspot` or `pipedrive`.
   - Set `enrichment_provider` to `apollo`, `clearbit`, or `mock_demo` (for zero-key demos).
   - Adjust `target_industries`, `min_headcount`, `max_headcount`, `hot_score_threshold`, `warm_score_threshold`, `owner_slack_channel`, `hubspot_portal_id` / `pipedrive_company_domain`, and `audit_sheet_id`.
3. **Connect Credentials (no secrets are stored in JSON):**
   - **Apollo:** HTTP Header Auth credential with header name `x-api-key` and your Apollo API key.
   - **HubSpot:** HTTP Header Auth credential with header name `Authorization` and value `Bearer YOUR_PRIVATE_APP_TOKEN` (scopes: `crm.objects.contacts.read/write`, `crm.objects.deals.write`, `crm.objects.notes.write`).
   - **Pipedrive:** HTTP Query Auth credential with query name `api_token` and your Pipedrive API token.
   - **Slack:** HTTP Header Auth credential with header name `Authorization` and value `Bearer YOUR_SLACK_BOT_TOKEN` (`chat:write` scope).
   - **Google Sheets:** Google Sheets OAuth2 credential + create a tab named `Lead_Audit_Log` using the headers in `sample-data/lead_audit_log_template.csv`.
4. **Connect Inbound Forms:** Point Typeform, Tally, Calendly, Webflow, or WordPress webhook POST requests to your n8n production webhook URL `/webhook/b2b-lead-intake`.

## 5-Minute Live Client Demo Script

1. **Show the canvas (45 sec):** Walk left-to-right across the 5 color-coded sticky notes to show intake hygiene, credit-saving enrichment, transparent ICP scoring, dual-CRM dedup, and Slack hot alerts.
2. **Show the `Config` node (45 sec):** Highlight how switching between HubSpot and Pipedrive or changing ICP headcount/industries takes 10 seconds with zero code edits.
3. **Run 1-click demo (90 sec):** Set `enrichment_provider` to `mock_demo` (or live Apollo), click **Execute Workflow** on `Manual Demo Trigger`, and open the output of `Score ICP & Draft Opener` to show the exact 100/100 breakdown and 3-sentence opener.
4. **Show resilience & dedup (90 sec):** Explain how disposable spam is rejected before burning Apollo credits, how a 429 API timeout still scores and syncs via `partial_fallback`, and how repeat form submits update the existing CRM record instead of creating duplicates.
5. **Show Slack alert & Audit Sheet (30 sec):** Point to the Slack Block Kit card (speed-to-lead under 5 minutes) and `Lead_Audit_Log` (full UTM attribution).

## Automated Verification Suite

Run the included Node.js verification script to validate workflow structure, canvas layout (zero overlapping nodes or sticky notes), security/typography hygiene, and execute the exact Code nodes from `workflow.json` across all 6 sample scenarios plus the Error Trigger:

```bash
node test_workflow.mjs
```

## Folder Contents

- `workflow.json`: Importable n8n workflow (42 nodes, 5 sticky notes, dual CRM, Error Trigger)
- `sample-data/sample_leads.json`: 6 realistic test payloads (Enterprise HOT HubSpot, Mid-market WARM Pipedrive, Personal Gmail NURTURE, Existing contact dedup, Apollo 429 fallback, Disposable spam rejection)
- `sample-data/lead_audit_log_template.csv`: Exact column headers for Google Sheets `Lead_Audit_Log`
- `test_workflow.mjs`: Automated verification and scenario test runner

---

## Kratki sažetak na hrvatskom (za Silvija)

Ovaj workflow je glavni **Upwork B2B proizvod** (procjena $800 do $2.000 za postavljanje + $150 do $300/mj održavanje) koji B2B timovima zamjenjuje skupi Clay ($185 do $495/mj) i HubSpot Ops Hub Pro. Prima upite s Typeforma, Tallyja, Calendlyja, Webflowa ili WordPressa, odbacuje spam/jednokratne adrese prije trošenja API kredita, obogaćuje korporativne domene preko Apolla/Clearbita uz automatski fallback kod greške (429/timeout), računa potpuno transparentan 0 do 100 ICP bodovni rezultat s gotovim uvodom od 3 rečenice, radi deduplicirani upis u **HubSpot ili Pipedrive** (bez duplih kontakata i dealova), šalje trenutnu Slack obavijest za `HOT` leadove i sve bilježi u Google Sheet `Lead_Audit_Log`.
