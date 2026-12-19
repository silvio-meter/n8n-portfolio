# Job-Ad Radar (n8n Portfolio Workflow 5)

Automated, 100% deterministic remote job-ad radar built in n8n (0 AI tokens). On weekday mornings (07:30 Europe/Zagreb) or on manual run, it polls three public keyless remote job APIs, filters roles against strict criteria, deduplicates against Google Sheets, and emails a concise digest of up to 8 verified links to the owner.

![Workflow architecture: 05. Job-ad radar](../docs/screenshots/05-job-ad-radar.png)

## Live Data Sources (Keyless, Verified HTTP 200)
1. **Remotive** (`https://remotive.com/api/remote-jobs?limit=50`)
2. **Jobicy** (`https://jobicy.com/api/v2/remote-jobs?count=50`)
3. **Himalayas** (`https://himalayas.app/jobs/api?limit=50`)

Each HTTP Request node uses `executeOnce: true`, `alwaysOutputData: true`, and `onError: "continueRegularOutput"` so a temporary outage on one feed never stops the run.

## Filtering & Scoring Criteria (Configured in `Postavke`)
- **Target roles (English or Croatian):**
  - AI deployment & automation (AI deployment, AI automation, workflow automation, n8n, Zapier, RPA)
  - AI evaluation (AI/LLM evaluation, AI data trainer, RLHF, prompt engineering)
  - Implementation & onboarding (implementation manager/specialist/consultant, technical/client onboarding, solutions engineer)
  - Customer Success (CSM, Customer/Client Success, Account Management)
- **Hard exclusions:**
  - Excluded companies: `Automattic` (configurable via `excluded_companies`).
  - Frontline customer support (Tier 1, helpdesk, technical support specialist/agent, call center).
  - Roles not open to Croatia (US-only, UK-only, Canada-only, Germany-only, APAC/LATAM-only, on-site/hybrid outside Croatia). Allows Croatia, EU, EMEA, Europe, Worldwide, and Anywhere remote.
  - Explicitly listed salary below **2,200 EUR net/month**. Conversion thresholds in `Postavke`: `min_net_monthly_eur = 2200`, `min_gross_monthly_eur = 3300`, `min_gross_annual_eur = 39600` (with configurable FX rates for USD, GBP, CHF, CAD, AUD). Roles that omit salary are kept and labeled `nije navedena`.
- **Digest & idempotency:**
  - Deduplicates by `job_key` and canonical URL (stripping `utm_*` tracking parameters) against the `Oglasi` tab.
  - Caps each email at `max_per_email = 8` verified links.
  - Sends **nothing** when 0 new matching roles are found (every run is still logged to `Pokretanja`).
  - Sends only to the owner's email (`owner@example.com`). Never applies or contacts employers.

## Google Sheet Structure
Spreadsheet title: **Radar oglasa za posao**
- **`Oglasi`**: `job_key`, `datum_pronalaska`, `izvor`, `tvrtka`, `pozicija`, `lokacija`, `placa`, `kategorija`, `ocjena`, `razlog`, `url`, `status`
- **`Pokretanja`**: `run_id`, `datum_vrijeme`, `dohvaceno`, `kandidata`, `novih_poslano`, `greske_izvora`, `napomena`

CSV header templates are included in `test-data/`.

## Setup
1. Import `workflow.json` into n8n (imports inactive by default).
2. Connect your Google Sheets OAuth2 credential (`YOUR_GOOGLE_SHEETS_CREDENTIAL_ID`) and Gmail OAuth2 credential (`YOUR_GMAIL_CREDENTIAL_ID`).
3. Update `sheet_url` and `notify_email` in the `Postavke` node if using your own copy of the Google Sheet.
4. Assign your Error Workflow in n8n workflow settings.
5. Run `Rucno: provjeri oglase` once to test live fetching, then run a second time to confirm idempotency (0 duplicates, 0 emails).
