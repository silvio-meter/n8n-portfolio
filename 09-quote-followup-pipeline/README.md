# Quote Follow-up & Pipeline Automation (n8n + Gmail Drafts + Google Sheets)

![Workflow architecture: 09. Quote Follow-up & Pipeline Automation](../docs/screenshots/09-quote-followup-pipeline.png)

## What it does
Small and mid-sized B2B businesses (PVC/ALU windows, solar installations, renovations, metalwork, engineering, agencies) routinely send quotes worth 1,500 to 50,000+ EUR from Gmail and forget to follow up when work gets busy.

This workflow tracks every sent quote in a single `Quote_Pipeline` Google Sheet and prepares personalized **Gmail Drafts** on **Day 3**, **Day 7**, and **Day 14** without ever auto-sending an email to a client.

### Four coordinated flows
1. **Flow A: Quote Intake & Tracking**
   - Triggers via Webhook (`POST /quote-intake`) or Gmail Sent messages labeled `Ponuda`.
   - Normalizes all fields (`quote_id`, `client_name`, `client_email`, `company`, `service_description`, `amount_eur`, `sent_date`, `status`, `followup_stage`, `renewal_date`, `thread_id`), validates email format, deduplicates by `quote_id` / `client_email`, and upserts `Quote_Pipeline`.
2. **Flow B: Reply / Stop Detector (Safety Guard)**
   - Checks Gmail inbox every 2 hours (Mon-Sat, 07:00 to 20:00 Europe/Zagreb) against open `Sent` quotes by `thread_id` or `client_email`.
   - Immediately sets `status = Replied` and `stop_followups = true`, logs `replied_at`, and alerts the owner so no awkward follow-up is ever drafted after a client has already replied.
3. **Flow C: Daily Follow-up Engine (Mon-Fri 08:30 Europe/Zagreb)**
   - **Day 3 (Stage 1):** Friendly check-in ("Did you get a chance to review the quote?") -> creates Gmail Draft + sets `followup_stage = 1`.
   - **Day 7 (Stage 2):** Value and clarification follow-up (offers a quick 10-minute call) -> creates Gmail Draft + sets `followup_stage = 2`.
   - **Day 14 (Stage 3):** Polite close-the-loop message (no pressure, leaves the door open) -> creates Gmail Draft + sets `followup_stage = 3` and `status = Stale`.
   - **High-Value Escalation:** If `amount_eur >= 3000` and still unanswered at Day 7 or Day 14, posts a priority alert to `OWNER_ALERT_WEBHOOK_URL` (Slack, WhatsApp webhook, or internal endpoint) with the exact euro value at risk.
   - **Annual B2B Renewal Reminder:** For `status = Won` deals whose `renewal_date` is 25 to 32 days away, creates a renewal check-in Gmail Draft and logs `renewal_draft_created = true`.
4. **Flow D: Owner Daily Summary (Mon-Fri 08:45 Europe/Zagreb)**
   - Sends one concise morning briefing email listing how many drafts are waiting in Gmail Drafts, total active EUR pipeline, high-value quotes awaiting reply, and recently replied clients. Includes a Manual Trigger for live demos.

## Safety & reliability design
- **Human-in-the-loop by default:** Client-facing follow-ups are strictly created as **Gmail Drafts** (`resource: draft, operation: create`). The owner reviews and clicks Send.
- **Zero awkward follow-ups:** Flow B stops follow-ups automatically the moment a reply arrives.
- **Deterministic templates:** Works reliably out of the box with zero external model dependency or token cost.
- **Deduplication & validation:** Rejects malformed webhook payloads with HTTP 400 and skips duplicate `quote_id` entries cleanly.
- **No hardcoded secrets:** Uses n8n credentials and environment variables (`QUOTE_PIPELINE_SHEET_ID`, `OWNER_EMAIL`, `OWNER_ALERT_WEBHOOK_URL`, `SENDER_NAME`, `SENDER_COMPANY`).

## Files in this folder
- `workflow.json` : Full 38-node n8n workflow (34 operational nodes + 4 grouped sticky notes)
- `../docs/screenshots/09-quote-followup-pipeline.png` : High-resolution 2x DPI architecture diagram
- `README.md` : English documentation
- `README.hr.md` : Croatian documentation
- `test-data/sheet-template-quote-pipeline.csv` : Ready-to-import Google Sheet template with Croatian SMB sample quotes
- `test-data/quote-pipeline-schema.json` : Column schema and allowed status values
- `test-data/payload-01-new-quote-pvc.json` : Sample webhook payload (PVC/ALU windows, 6,850 EUR)
- `test-data/payload-02-high-value-solar.json` : Sample high-value payload (15 kW solar, 16,900 EUR)
- `test-data/payload-03-invalid-missing-email.json` : Invalid payload for HTTP 400 validation check

## Setup (5 minutes)
1. Import `test-data/sheet-template-quote-pipeline.csv` into Google Sheets and name the tab `Quote_Pipeline`.
2. In n8n, set environment variables:
   - `QUOTE_PIPELINE_SHEET_ID` (your Google Sheet ID)
   - `OWNER_EMAIL` (email receiving reply alerts and the 08:45 morning digest)
   - `OWNER_ALERT_WEBHOOK_URL` (Slack, WhatsApp, or Make/n8n webhook for quotes >= 3,000 EUR)
   - `SENDER_NAME` and `SENDER_COMPANY` (signature used in follow-up drafts)
3. Import `workflow.json` into n8n and connect your **Gmail OAuth2** and **Google Sheets OAuth2** credentials.
4. Create a Gmail label named `Ponuda` for automatic intake from sent emails, or log quotes via `POST /webhook/quote-intake`.
5. Run the Manual Trigger in Flow D to verify the daily summary email, then activate the workflow.

## Quick curl tests
```bash
# 1. Log a new PVC/ALU quote (HTTP 200)
curl -X POST https://your-n8n.example.com/webhook/quote-intake \
  -H "Content-Type: application/json" \
  -d @test-data/payload-01-new-quote-pvc.json

# 2. Log a high-value solar quote with annual renewal date (HTTP 200)
curl -X POST https://your-n8n.example.com/webhook/quote-intake \
  -H "Content-Type: application/json" \
  -d @test-data/payload-02-high-value-solar.json

# 3. Invalid payload missing valid email (HTTP 400)
curl -X POST https://your-n8n.example.com/webhook/quote-intake \
  -H "Content-Type: application/json" \
  -d @test-data/payload-03-invalid-missing-email.json
```
