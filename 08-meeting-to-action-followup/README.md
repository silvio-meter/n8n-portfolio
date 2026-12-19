# Meeting-to-Action & Client Follow-up Pipeline (n8n + Notion + Google Sheets + Gmail Drafts + Slack)

A production-ready Customer Success and Implementation workflow in n8n that turns raw meeting transcripts (Google Meet, Zoom, or manual uploads) into structured Notion meeting notes, individual Notion tasks, spreadsheet logs, Slack recaps with risk escalation, and human-reviewed Gmail Drafts.

I built this pipeline for Customer Success, Account Management, Implementation, and Agency teams that lose momentum after calls: decisions stay buried in transcripts, action items slip without owners or due dates, and follow-up emails take too long to write. This workflow automates the heavy lifting while keeping a strict human-in-the-loop boundary so no email is ever auto-sent to a client.

![status](https://img.shields.io/badge/n8n-2.x-orange) ![nodes](https://img.shields.io/badge/nodes-35-blue) ![notion](https://img.shields.io/badge/Notion-API%202022--06--28-000000) ![human-in-the-loop](https://img.shields.io/badge/follow--up-Gmail%20Drafts%20Only-16a34a)

![Workflow architecture: 08. Meeting-to-Action & Client Follow-up Pipeline](../docs/screenshots/08-meeting-to-action-followup.png)

## What it does

Both the webhook trigger (`POST /webhook/meeting-followup`) and the manual test trigger pass through a single **Settings** node (`sheet_url`, `meeting_log_tab`, `action_items_tab`, `NOTION_MEETINGS_DB_ID`, `NOTION_TASKS_DB_ID`, `LLM_API_URL`, `LLM_MODEL`, `slack_channel = #account-updates`, `SLACK_OWNER_ALERT_CHANNEL`, and transcript/action-item limits).

1. **Intake & Validation:** Validates required fields (`meeting_title` min 3 chars, `transcript` min 120 chars), normalizes `meeting_type` (`client` or `internal`), checks `client_email` format, and builds a deterministic `meeting_key` hash. Invalid payloads are rejected immediately with HTTP 400.
2. **Idempotency & Transcript Preprocessing:** Looks up `meeting_key` in Google Sheets (`Meeting_Log`). Re-sending the same webhook returns HTTP 200 (`duplicate_skipped`) before hitting the LLM, preventing duplicate Notion pages, tasks, or Gmail drafts. For new meetings, a preprocessing node strips timestamps, detects speakers, estimates duration, extracts explicit date mentions, and trims cleanly to a safe token budget while preserving opening context and closing commitments.
3. **AI Structured Extraction & Deterministic Fallback:** Sends the fenced transcript JSON to an OpenAI-compatible HTTP Request node (`temperature: 0.2`, `response_format: json_object`) to extract `executive_summary`, `decisions`, `action_items`, `open_questions`, `risk_flags`, `sentiment` (`positive` | `neutral` | `at_risk`), and `followup_email`. A guardrail Code node enforces valid enums, strips em/en dashes, defaults missing due dates to +3 business days, and caps action items at 15. If the LLM fails or returns invalid JSON, a deterministic rule-based fallback extracts tasks/decisions/risks, sets `degraded_mode: true`, and posts an owner-only alert to Slack.
4. **Notion & Action Items Sync:** Creates a structured Meeting Notes page in the Notion Meetings database (Notion API `2022-06-28`), then splits `action_items` to create one linked Notion Task page per action item (`Status = To Do`) and appends each task to the `Action_Items` tab in Google Sheets for easy filtering and reporting.
5. **Draft-Only Client Routing & Slack Recap:**
   - **Client meeting + valid `client_email`:** Creates a **Gmail Draft ONLY** (`resource: "draft"`, `operation: "create"`) addressed to the client for human review before sending.
   - **Internal meeting or missing `client_email`:** Skips Gmail Draft cleanly (`SKIPPED_INTERNAL` or `SKIPPED_NO_CLIENT_EMAIL`).
   - **Always:** Upserts the summary row in Google Sheets (`Meeting_Log`), posts a concise recap to `#account-updates` in Slack (adding an immediate escalation callout whenever `sentiment === "at_risk"` or any `risk_flags` item has `severity === "high"`), and returns a structured HTTP 200 JSON response.

## Business value

- **Customer Success & Account Management:** Turns every QBR and check-in into an instant risk radar, Notion record, and ready-to-review client recap within seconds of hanging up.
- **SaaS Implementation & Onboarding:** Separates internal (`us`) vs external (`client`) task ownership with explicit due dates so kickoff commitments do not slip.
- **Agencies & Consultancies:** Keeps internal standups and client calls in one consistent Notion and Sheets operating log without leaking internal notes into client drafts.

## Safety & reliability design

- **Strict Draft-Only Rule:** There are zero Gmail send nodes in this workflow. Client follow-up emails are exclusively created as Gmail Drafts so a human always reviews and clicks Send.
- **Prompt-Injection Defense:** Transcripts are serialized inside an `untrusted_transcript` JSON field, and downstream JavaScript strictly validates enums, lengths, and date formats.
- **Graceful Degradation:** External API nodes use `continueRegularOutput` so a temporary Notion, Slack, or LLM hiccup never drops the meeting record. LLM failures trigger deterministic rule-based extraction plus an owner-only Slack alert.
- **Idempotency:** Deterministic `meeting_key` deduplication guarantees safe webhook retries.

## Files in this folder

- `workflow.json`: Ready-to-import n8n 2.x workflow (35 nodes: 30 operational + 5 sticky notes).
- `test-data/sheet-template-meeting-log.csv`: Template for the `Meeting_Log` tab with 2 realistic demo rows.
- `test-data/sheet-template-action-items.csv`: Template for the `Action_Items` tab with 3 realistic demo rows.
- `test-data/notion-schema.json`: Reference schema for both Notion databases (Meetings DB and Action Items DB).
- `test-data/payload-01-client-kickoff.json`: B2B SaaS onboarding kickoff (client email -> Notion + Sheets + Gmail Draft + Slack recap).
- `test-data/payload-02-internal-standup.json`: Internal CS & Delivery standup (no client email -> Notion + Sheets + Slack recap, skips Gmail Draft).
- `test-data/payload-03-at-risk-escalation.json`: Client QBR with timeline/renewal risk flags (`at_risk` escalation callout in Slack + careful Gmail Draft).
- `test-data/payload-04-invalid-short.json`: Invalid/too-short transcript (clean HTTP 400 validation rejection).
- `README.hr.md`: Documentation in Croatian.

## Setup (5 minutes)

1. **Google Sheets:** Create a spreadsheet with two tabs: `Meeting_Log` and `Action_Items`. Import `test-data/sheet-template-meeting-log.csv` and `test-data/sheet-template-action-items.csv`.
2. **Notion Databases:** Create two Notion databases matching `test-data/notion-schema.json` (Meetings DB and Action Items DB) and share both with your Notion internal integration.
3. **Environment Variables (n8n):**
   - `NOTION_MEETINGS_DB_ID`: Database ID of your Notion Meetings database.
   - `NOTION_TASKS_DB_ID`: Database ID of your Notion Action Items database.
   - `LLM_API_URL`: OpenAI-compatible chat completions endpoint (default: `https://api.openai.com/v1/chat/completions`; works with xAI Grok, OpenAI, OpenRouter, etc.).
   - `LLM_MODEL`: Model name (default: `gpt-4o-mini`, or e.g. `grok-3-mini`).
   - `SLACK_OWNER_ALERT_CHANNEL`: Internal ops channel for degraded-mode alerts (default: `#ops-alerts`).
4. **Import & Connect Credentials:** Import `workflow.json` into n8n 2.x and map the placeholder credentials:
   - `YOUR_LLM_API_CREDENTIAL_ID` (HTTP Header Auth: `Authorization: Bearer YOUR_API_KEY`)
   - `YOUR_NOTION_CREDENTIAL_ID` (HTTP Header Auth: `Authorization: Bearer YOUR_NOTION_SECRET`)
   - `YOUR_GOOGLE_SHEETS_CREDENTIAL_ID` (Google Sheets OAuth2)
   - `YOUR_GMAIL_CREDENTIAL_ID` (Gmail OAuth2)
   - `YOUR_SLACK_CREDENTIAL_ID` (Slack OAuth2)
5. **Configure Settings:** Open the **Settings** node, paste your `sheet_url`, and adjust `slack_channel` if needed.

## Quick curl tests

Replace `https://your-n8n-host/webhook/meeting-followup` with your active n8n webhook URL:

```bash
# 1. Client onboarding kickoff (full Notion + Sheets + Gmail Draft + Slack)
curl -X POST https://your-n8n-host/webhook/meeting-followup \
  -H "Content-Type: application/json" \
  -d @test-data/payload-01-client-kickoff.json

# 2. Internal standup (Notion + Sheets + Slack, skips Gmail Draft)
curl -X POST https://your-n8n-host/webhook/meeting-followup \
  -H "Content-Type: application/json" \
  -d @test-data/payload-02-internal-standup.json

# 3. At-risk client QBR (Slack escalation callout + careful Gmail Draft)
curl -X POST https://your-n8n-host/webhook/meeting-followup \
  -H "Content-Type: application/json" \
  -d @test-data/payload-03-at-risk-escalation.json

# 4. Invalid short payload (HTTP 400 validation rejection)
curl -i -X POST https://your-n8n-host/webhook/meeting-followup \
  -H "Content-Type: application/json" \
  -d @test-data/payload-04-invalid-short.json
```
