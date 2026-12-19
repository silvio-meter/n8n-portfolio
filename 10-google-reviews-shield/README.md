# Google Reviews + Negative Feedback Shield (n8n)

![Workflow diagram](../docs/screenshots/10-google-reviews-shield.png)

A production-grade n8n workflow that turns completed jobs into more 5-star Google reviews while catching unhappy customers privately before they leave a public 1-star rating.

Instead of sending every client straight to Google, the workflow first sends a lightweight 1-click satisfaction check (1 to 5 stars). Happy clients (4 or 5 stars) get a direct Google Review link. Unhappy clients (1 to 3 stars) see a private feedback form (no Google link), trigger an immediate urgent alert to the owner, and generate a polite **Gmail Draft** apology for the owner to review and send.

Croatian version: [README.hr.md](./README.hr.md)

## How it works

### 1. Eligibility check, 90-day deduplication & 1-click satisfaction email
- **Triggers:** Daily schedule at 10:00 (`Europe/Zagreb`) reading the Google Sheet `Recenzije`, plus an optional `POST /webhook/review-job-completed` webhook to queue completed jobs directly from a CRM, POS, or invoicing tool.
- **Eligibility & spam protection:**
  - Selects rows with `status` empty or `pending` whose `datum_usluge` is 1 to 3 days ago (configurable in `Settings`).
  - Enforces a **90-day deduplication rule** per normalized email address so the same client is never asked twice within 90 days.
  - Respects `opt_out = DA` on any past or current row.
  - Validates email format: invalid or missing emails are never guessed; the owner receives an email alert and the row is marked `needs_check`.
- **1-click check:** Sends a clean HTML email with 5 clickable star buttons (1 to 5) and an opt-out link. The public Google Review link is never shown at this stage.

### 2. Satisfaction filter (Happy Path vs. Negative Feedback Shield)
- **Webhook receiver:** `GET /webhook/review-rating?job_id=...&token=...&rating=...` validates the token against the Google Sheet and routes by rating:
  - **Happy path (4 or 5 stars):** Returns a branded thank-you HTML page with a direct button to the Google Review URL and updates the sheet (`status = happy_sent_google_link`, `ocjena`, `rated_at`).
  - **Shield path (1, 2, or 3 stars):**
    - Returns a calm HTML apology page with a private comment form (does NOT show the Google Review link).
    - Sends an immediate urgent email alert to `OWNER_EMAIL` (and optionally posts to a Slack, Telegram, or WhatsApp webhook via `OWNER_ALERT_WEBHOOK_URL`, with `continueOnFail: true`).
    - Creates a **Gmail Draft** (never auto-sent!) addressed to the client with a personal apology and resolution message for the owner to review.
    - Updates the sheet (`status = unhappy_owner_alerted`, `ocjena`, `rated_at`).
  - **Private comment submission:** `POST /webhook/review-feedback` saves the client's private comment to `komentar_klijenta` in Google Sheets and forwards it straight to the owner.
  - **Opt-out:** `action=optout` marks `opt_out = DA` and confirms the opt-out in HTML.

### 3. Gentle 1x reminder after 3 days & weekly summary
- **Daily 11:00 reminder check:** Finds rows where `status = check_sent`, `reminder_sent != DA`, `opt_out != DA`, and `check_sent_at` is at least 3 days old (within 10 days). Sends one gentle reminder and sets `reminder_sent = DA` so it never repeats.
- **Monday 08:30 weekly report:** Calculates last 7 days metrics (checks sent, reminders sent, happy 4-5 ratings, shielded 1-3 ratings, opt-outs, average score), emails the owner, and appends a row to the `Tjedni_Sazetak` tab.

## Included files

- `workflow.json`: Production-grade n8n 2.x workflow (46 nodes total: 42 functional nodes + 4 sticky notes, zero hardcoded secrets).
- `../docs/screenshots/10-google-reviews-shield.png`: High-resolution 2x DPI workflow diagram.
- `sample-data/sheet-template-recenzije.csv`: Google Sheet template for the `Recenzije` tab with 6 realistic test rows covering all branches.
- `sample-data/sheet-template-tjedni-sazetak.csv`: Google Sheet template for the `Tjedni_Sazetak` tab.
- `sample-data/webhook-job-completed.json`: Example JSON payload for `POST /webhook/review-job-completed`.

## Google Sheet schema (`Recenzije` tab)

| Column | Purpose |
|---|---|
| `id_posla` | Unique job ID (e.g. `R-101`), used as the matching key for updates |
| `ime_klijenta` | Client name |
| `email` | Client email address |
| `datum_usluge` | Service completion date (`YYYY-MM-DD`) |
| `usluga` | Short description of the completed service |
| `status` | `pending`, `check_sent`, `happy_sent_google_link`, `unhappy_owner_alerted`, `needs_check`, or `opted_out` |
| `opt_out` | `NE` or `DA` |
| `token` | Generated per-job verification token |
| `check_sent_at` | Timestamp when initial 1-click check was sent |
| `reminder_sent` | `NE` or `DA` (strictly max 1 reminder) |
| `reminder_sent_at` | Timestamp when the single reminder was sent |
| `ocjena` | Numeric rating clicked (1 to 5) |
| `rated_at` | Timestamp when the client clicked a rating |
| `komentar_klijenta` | Private comment submitted on the shield form |
| `napomena` | Status notes or error reason |

## Setup

1. Create a Google Sheet with two tabs: `Recenzije` (import `sample-data/sheet-template-recenzije.csv`) and `Tjedni_Sazetak` (import `sample-data/sheet-template-tjedni-sazetak.csv`).
2. Import `workflow.json` into n8n 2.x and connect your **Google Sheets OAuth2** and **Gmail OAuth2** credentials.
3. Configure environment variables in n8n (or adjust defaults in `Settings`):
   - `GOOGLE_SHEET_ID`
   - `BUSINESS_NAME`
   - `OWNER_EMAIL`
   - `GOOGLE_REVIEW_URL`
   - `WEBHOOK_BASE_URL` (your public n8n URL, e.g. `https://n8n.yourdomain.com`)
   - `REVIEW_TOKEN_SALT` (random string)
   - `OWNER_ALERT_WEBHOOK_URL` (optional Slack, Telegram, or WhatsApp webhook URL)
4. Activate the workflow and test with `sample-data/webhook-job-completed.json`.
