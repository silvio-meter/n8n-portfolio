# LOGOSOM lead intake and qualification (n8n)

Workflow 1 of 5 in a portfolio of production-style n8n automations.

A small business loses leads in two ways: slow replies and messy inboxes. This workflow takes every contact form submission, filters spam, classifies the request with an LLM, stores the lead in Google Sheets (one row per email address), prepares a reply as a **Gmail draft** and tells the owner. **Nothing is ever sent to a lead automatically.** The owner reads the draft, edits it if needed and presses Send himself.

Built for LOGOSOM (a sole proprietorship in Osijek, Croatia: websites, automation, maintenance), but the pattern fits any service business.

![Workflow architecture: 01. Lead intake and qualification](../docs/screenshots/01-logosom-lead-intake.png)

## What it does

| Step | Result |
| --- | --- |
| Website form posts JSON to a webhook | Lead enters the flow |
| Validation and normalization (no AI cost) | Empty, malformed, honeypot and link-spam submissions are rejected before any LLM call |
| LLM classification with a strict JSON schema | Service type, urgency, budget hint, language, summary, suggested reply |
| Fallback if the model fails or returns invalid JSON | The lead is still stored and gets a generic holding reply, flagged `ai_status = fallback` |
| Dedupe by email | Repeat enquiries update the same row, count increments, history is kept |
| Google Sheets upsert | One row per lead, source of truth |
| Gmail draft (never send) | Reply in the lead's language, formal "Vi" in Croatian |
| Owner notification email | Summary, contact details, draft status |
| `200 OK` to the website | Sent as soon as the lead is safely stored, so the visitor never waits for the LLM-to-Gmail chain |
| Error workflow | Separate workflow emails the owner when something breaks after retries |

## Architecture

```mermaid
flowchart TD
    A[Website form] -->|POST JSON| W[Webhook]
    W --> S[Postavke: config values]
    S --> V[Normalizacija i validacija]
    V --> I{Upit valjan?}
    I -- no --> R1[Odgovor: odbijeno 422 or silent 200 for honeypot]
    I -- yes --> L[AI klasifikacija: LLM chain + structured parser]
    L -- ok --> P[Obrada AI izlaza: enum checks, signature]
    L -- error after 3 tries --> F[AI rezervni plan]
    F --> P
    P --> G[Pronadji postojeci redak: Sheets lookup by email]
    G --> D[Dedupe i priprema retka]
    D --> U[Upisi ili azuriraj lead: Sheets upsert]
    U --> R2[Odgovor: 200 OK]
    U --> Q{Treba nacrt?}
    Q -- yes --> GD[Kreiraj Gmail nacrt]
    Q -- no, solicitation --> N
    GD --> N[Priprema obavijesti]
    N --> M[Obavijest Silviju: Gmail send to owner only]
    E[Any unhandled error] -.-> EW[Error workflow: email owner]
    T[Test form workflow] -->|same JSON| W
```

## Files

| File | Purpose |
| --- | --- |
| `workflow.json` | Main workflow (21 nodes incl. 3 sticky notes) |
| `error-workflow.json` | Error handler: Error Trigger, formatter, Gmail notification |
| `test-form-workflow.json` | Optional n8n Form Trigger that posts to the production webhook (manual testing) |
| `test-payloads/` | Five `curl` scripts: Croatian, English, two spam types |
| `sheet-template.csv` | Header row of the "LOGOSOM leads" spreadsheet (kept as backup; the sheet itself is already created) |
| `README.hr.md` | Short Croatian setup guide |

## Nodes

Node names are Croatian (the owner's convention), explained here.

| Node | Type | What it does |
| --- | --- | --- |
| Webhook: kontakt forma | Webhook v2 | `POST /webhook/logosom-lead-intake`, responds via a Respond node, CORS limited to logosom.hr |
| Postavke | Set | All placeholders in one place: `notify_email`, `owner_name`, `business_name`, `sheet_url`, honeypot field names, minimum message length. n8n 2 blocks `$env` in nodes by default, so config lives here |
| Normalizacija i validacija | Code | Accepts `name/ime`, `email`, `phone/telefon`, `message/poruka`, `page/source/izvor`. Strips HTML and control characters, lowercases email, caps lengths. Rejects: honeypot (silent 200), missing name, bad email, message under 10 chars, more than 2 links, spam keywords |
| Upit valjan? | If | Routes valid vs rejected |
| Odgovor: odbijeno | Respond to Webhook | `422 {ok:false, reason}` or silent `200 {ok:true}` for bots |
| AI klasifikacija | Basic LLM Chain v1.9 | Prompt treats the lead text as data, never as instructions. 3 tries, 2 s apart. On error goes to the error output |
| xAI Grok Chat Model | xAI Grok Chat Model | The LLM provider used in the earlier LOGOSOM workflows. Swap for any chat model node if needed |
| Parser strukture | Structured Output Parser v1.3 | Manual JSON schema with enums, all fields required, no extra fields |
| AI rezervni plan | Set | Records the error text and lets the flow continue |
| Obrada AI izlaza | Code | Re-validates enums, replaces en and em dashes in the reply, builds the signature and subject, and builds the generic fallback reply (language guessed from the text) |
| Pronadji postojeci redak | Google Sheets v4.5 | Looks up `email`; `Always Output Data` is on so an empty result continues |
| Dedupe i priprema retka | Code | New lead or repeat? Builds `lead_id`, `broj_upita`, `status`, message history |
| Upisi ili azuriraj lead | Google Sheets v4.5 | Append or update, matching on `email`. The manual `napomena` column is never written |
| Odgovor: 200 OK | Respond to Webhook | Runs as soon as the row is stored |
| Treba nacrt? | If | Skips the draft when the AI flags the message as a sales pitch or spam |
| Kreiraj Gmail nacrt | Gmail v2.1 (draft, create) | Creates a draft addressed to the lead. Retries 3 times. If it still fails the flow continues and the notification says so |
| Priprema obavijesti | Code | Builds the owner email |
| Obavijest Silviju | Gmail v2.1 (message, send) | Sends to the owner address only. Retries 3 times |

### Statuses in the sheet

`NOVI` (new), `PONOVNI UPIT` (repeat enquiry), `MOGUCE SPAM` (AI thinks it is a sales pitch). You set the rest by hand, for example `u razgovoru`, `dobiven`, `izgubljen`. A repeat enquiry on a lead in an open conversation keeps your status; on a closed lead it becomes `PONOVNI UPIT`.

## Sheet columns

Spreadsheet name `LOGOSOM leads`, tab name `Leads` (import `sheet-template.csv`).

| Column | Meaning |
| --- | --- |
| `lead_id` | `L-YYYYMMDD-XXXX`, kept on repeat enquiries |
| `email` | Lowercase, the dedupe key |
| `ime`, `telefon` | Contact |
| `poruka` | Latest message |
| `povijest_poruka` | Earlier messages (newest first, max 3000 chars) |
| `izvor` | Page or source sent by the form |
| `kanal` | `webhook` or `test-forma` |
| `jezik` | `hr` or `en` |
| `vrsta_usluge` | `web stranica`, `automatizacija`, `održavanje`, `ostalo` |
| `hitnost` | `niska`, `srednja`, `visoka` |
| `budzet_naznaka` | Budget hint from the message or `nije navedeno` |
| `sazetak` | One or two sentence summary in Croatian |
| `ai_status` | `ok` or `fallback` |
| `status` | See above |
| `broj_upita` | Number of enquiries from this email |
| `prvi_upit`, `zadnji_upit` | ISO timestamps (Europe/Zagreb) |
| `napomena` | Free notes, never overwritten by n8n |

## How human approval works

1. The workflow only **creates a draft** (Gmail node, resource `draft`, operation `create`). There is no Gmail send node addressed to a lead anywhere in the workflow.
2. The only Gmail send is the notification, and its recipient is the owner address from `Postavke`.
3. The owner opens the draft in Gmail, edits it and sends it himself.
4. The LLM is told to give no prices, deadlines or promises, to add no links and to ask at most two clarifying questions. Because the owner reads every draft, that is a convenience and not the safety control.
5. The lead text is treated as untrusted. It is JSON-encoded into the prompt, the prompt says to ignore instructions inside it, the output must match a strict schema, and the result is re-checked in code.

## Setup

1. **Google Sheet (already done).** The spreadsheet [LOGOSOM leads](https://docs.google.com/spreadsheets/d/YOUR_SPREADSHEET_ID/edit), tab `Leads`, has the header row. Both Sheets nodes point to it (URL mode). The notification address is pre-filled with the owner's Gmail address in `Postavke` and in the error workflow.
2. **Credentials in n8n** (Credentials, Create):
   - `xAI account` (type xAI, API key from console.x.ai). Any chat model works if you swap the model node.
   - `Google Sheets account` (OAuth2).
   - `Gmail account` (OAuth2, scopes for compose and send).
3. **Import** `workflow.json`, `error-workflow.json` and optionally `test-form-workflow.json` (Workflows, menu, Import from file). Open every node that shows a credential warning and select the credential above.
4. **Check settings:**
   - `Postavke`: `notify_email`, `sheet_url`, `owner_name`, `business_name` are filled in; change them if you reuse this for another business.
   - `Webhook: kontakt forma`: adjust `Allowed Origins (CORS)` to your site.
   - Only the credential placeholders (`YOUR_XAI_CREDENTIAL_ID`, `YOUR_GOOGLE_SHEETS_CREDENTIAL_ID`, `YOUR_GMAIL_CREDENTIAL_ID`) remain.
5. **Error workflow.** In the main workflow open Settings and set Error Workflow to `LOGOSOM: obrada gresaka (error handler)`.
6. **Publish** the main workflow. The production URL is `http://localhost:5678/webhook/logosom-lead-intake` (while testing from the editor with "Listen for test event" use `/webhook-test/` instead).
7. **Website form.** Post JSON from your site, include a hidden honeypot input that humans never fill:

```html
<input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
```

```js
fetch('https://YOUR-PUBLIC-N8N-URL/webhook/logosom-lead-intake', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name, email, phone, message, page: location.href, website: honeypotValue })
});
```

A webhook on `localhost` is only reachable from your own computer. For the live site you need a public HTTPS URL (n8n Cloud, a server, or a tunnel).

## Test

Publish the workflow, then run the scripts in `test-payloads/` (set `N8N_URL` if your port differs):

```bash
cd test-payloads
bash 01-hr-web-stranica.sh      # Croatian lead, expect NOVI + Croatian draft
bash 01-hr-web-stranica.sh      # same email again: PONOVNI UPIT, broj_upita = 2
bash 02-hr-automatizacija-hitno.sh
bash 03-en-maintenance.sh       # English draft
bash 04-spam-honeypot.sh        # 200 {"ok":true}, nothing stored
bash 05-spam-seo-ponuda.sh      # 422 too_many_links, nothing stored
```

Or open the form of `test-form-workflow.json` (the node shows its Production URL). Expected after each valid lead: one new or updated sheet row, one draft in Gmail Drafts, one notification email.

To test the fallback, unselect the xAI credential (or use a wrong key) and send payload 01: the row appears with `ai_status = fallback` and a generic draft.

## Validation done

Validated on n8n 2.47.5 (self-hosted, Node 24) on a throwaway instance:

- `workflow.json`, `error-workflow.json` and `test-form-workflow.json` import cleanly with `n8n import:workflow`.
- Logic was run end to end through the real webhook with Google Sheets, Gmail and the LLM replaced by mock nodes (all other nodes unchanged): new lead, repeat lead (dedupe, status kept, history), AI error fallback, invalid AI JSON fallback, Gmail draft failure (flow continues and the notification says so), AI-flagged solicitation (no draft), honeypot, missing name, bad email, short message, link spam, and the form workflow posting to the webhook. Responses and outputs matched the expectations above.
- With the real nodes and fake credentials, the LLM chain failed against the API and the flow took the fallback branch as designed.

Not validated, because it needs real accounts: a live xAI response, real Google Sheets upsert and real Gmail draft creation. Test those once with your credentials (see Test).

## Design decisions and limits

- **Respond early.** The webhook answers 200 right after the row is saved, so the website never hangs on the LLM or Gmail. If the draft or notification fails later, the error workflow or the notification text tells the owner.
- **Form Trigger is a separate workflow.** n8n refuses to start a workflow that contains both a Form Trigger and a Respond to Webhook node, so the form is a tiny second workflow that posts to the webhook.
- **Dedupe window.** Dedupe is by email address only, with no time window.
- **Privacy.** The sheet holds personal data. Add a consent line to the website form, delete old rows regularly, and keep the sheet private.
- **Spam rules are deliberately simple.** The keyword list is in the `Normalizacija i validacija` node.
