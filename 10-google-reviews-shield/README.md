# Google Reviews + Direct Owner Feedback (n8n)

![Workflow diagram](../docs/screenshots/10-google-reviews-shield.png)

A production-grade n8n workflow (46 nodes, zero AI cost) that helps local service businesses collect more honest Google Reviews while giving every client a separate, optional channel to message the owner directly.

## Policy & Legal Compliance

This workflow is built strictly around **Google Maps UGC Policy (no review gating)**, **EU/Croatian Omnibus rules (ZZP)**, **ZEK Art. 50** (free 1-click opt-out), and **GDPR**:
- **No review gating or rating filtering**: every eligible client receives the exact same, direct primary link to leave an honest Google Review.
- **Separate optional direct feedback**: clients can optionally use a secondary link to send private feedback straight to the owner.
- **Pre-approved templates & human-in-the-loop replies**: invites and the single 3-day reminder use templates pre-approved by the owner, while replies to direct client feedback are created strictly as **Gmail Drafts** (never auto-sent).
- **Free 1-click opt-out**: every email includes an instant unsubscribe link (`GET /webhook/review-optout?token=...`) that sets `opt_out = DA` in Google Sheets.

## How It Works (4 Modules)

1. **Daily Invite (10:00 Europe/Zagreb) & Job Intake (`POST /webhook/review-job-completed`)**
   - Reads completed jobs from Google Sheets (`Recenzije`) or queues new jobs via webhook.
   - Applies 90-day per-email deduplication, opt-out checks, and email validation (invalid emails trigger an owner check alert).
   - Sends one clean, transparent email containing: primary Google Review link, optional direct owner feedback link, and free 1-click opt-out link.
2. **Optional Direct Feedback Form (`GET /webhook/direct-feedback`) & 1-Click Opt-Out (`GET /webhook/review-optout`)**
   - Validates the per-job token and serves a lightweight mobile-friendly HTML form for direct owner messages.
   - Handles instant opt-outs and updates `opt_out = DA` in Google Sheets.
3. **Direct Feedback Processing (`POST /webhook/direct-feedback`)**
   - Saves the client's message to Google Sheets (`status = direct_feedback_received`).
   - Sends an immediate urgent alert to the owner via Gmail and optional Slack/WhatsApp webhook.
   - Creates a polite personal **Gmail Draft** reply for the owner to review and send manually.
4. **Gentle 3-Day Reminder (1x, Daily 11:00) & Weekly Summary (Mon 08:30)**
   - Sends at most one gentle reminder after 3 days (skipping opted-out and already-responded rows).
   - Emails a concise weekly summary to the owner every Monday at 08:30 and appends metrics to `Tjedni_Sazetak`.

## Environment Variables & Setup

| Variable | Example | Purpose |
| --- | --- | --- |
| `GOOGLE_SHEET_ID` | `1AbC...` | Google Sheet with tabs `Recenzije` and `Tjedni_Sazetak` |
| `BUSINESS_NAME` | `Autoservis Horvat` | Business name used in email templates |
| `OWNER_EMAIL` | `owner@example.com` | Recipient for urgent alerts and weekly summary |
| `GOOGLE_REVIEW_URL` | `https://g.page/r/.../review` | Direct Google Business Profile review link |
| `WEBHOOK_BASE_URL` | `https://n8n.example.com` | Public base URL of your n8n instance |
| `REVIEW_TOKEN_SALT` | `random-secret-salt` | Salt used to generate deterministic per-job tokens |
| `OWNER_ALERT_WEBHOOK_URL` | `https://hooks.slack.com/...` | Optional Slack or WhatsApp webhook for urgent alerts |

## Quick Test (curl)

```bash
curl -X POST https://n8n.example.com/webhook/review-job-completed \
  -H "Content-Type: application/json" \
  -d @sample-data/webhook-job-completed.json
```

See `sample-data/` for Google Sheets CSV templates (`sheet-template-recenzije.csv` and `sheet-template-tjedni-sazetak.csv`).
