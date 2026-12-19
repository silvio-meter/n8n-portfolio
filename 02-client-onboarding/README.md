# Client onboarding and health tracking (n8n)

Workflow 2 of 5 in a portfolio of production-style n8n automations. It is a Customer Success showcase: turn "this lead became a client" into a structured start, a visible checklist, timely check-ins and an early warning when a client goes quiet.

Workflow 1 ([lead intake](../01-logosom-lead-intake/)) fills the `Leads` tab. When the owner changes a lead's status to `KLIJENT`, this workflow takes over. **Nothing is ever sent to a client automatically.** Welcome and check-in emails are Gmail drafts the owner reviews and sends himself. The only emails n8n sends go to the owner's own address.

![Workflow architecture: 02. Client onboarding](../docs/screenshots/02-client-onboarding.png)

## What it does

| Step | Result |
| --- | --- |
| Every 15 minutes, read `Leads` and `Klijenti` | Finds leads with status `KLIJENT` that are not onboarded yet |
| LLM writes an onboarding plan for the service type (web, automation, maintenance, other) | Strict JSON: welcome intro, 5 to 7 steps with day offsets, up to 3 kickoff questions. Fallback plan if the model fails |
| Drive folder for the client | Optional. If Drive fails, onboarding continues and the notification says so |
| Tasks written to tab `Zadaci` | One row per step with a due date. The owner ticks them off |
| Client row written to tab `Klijenti` | This row is the "already onboarded" marker, so nobody is onboarded twice |
| Gmail draft: welcome email | In the client's language, formal "Vi" in Croatian. Never sent |
| Daily at 08:00: health score for every active client | From days since last contact, overdue tasks and unconfirmed check-ins |
| Day 7 and day 30 check-ins | A Gmail draft appears on the due day and the owner is notified |
| Alert when score is low or the client is quiet | Email to the owner only, with a cooldown so it does not repeat daily |

## Architecture

```mermaid
flowchart TD
    T1[Every 15 min / manual] --> CFG[Postavke: config]
    T2[Daily 08:00 / manual] --> CFG
    CFG --> SW{Koja grana?}
    SW -- onboarding --> RL[Procitaj Leads]
    RL --> RK[Procitaj Klijenti]
    RK --> NK[Novi klijenti: status KLIJENT and not onboarded]
    NK --> AI[AI plan onboardinga: LLM + structured parser]
    AI -- ok --> OP[Obrada plana]
    AI -- error after 3 tries --> FB[AI rezervni plan]
    FB --> OP
    OP --> DR[Izradi Drive mapu, optional]
    DR --> PK[Priprema klijenta]
    PK --> ZS[Zadaci: stavke] --> UZ[Upisi zadatke: upsert Zadaci]
    UZ --> UK[Upisi klijenta: upsert Klijenti, the marker]
    UK --> GD[Kreiraj Gmail nacrt dobrodoslice]
    GD --> NN[Obavijest: novi klijent]
    SW -- daily --> DK[Dnevno: citaj klijente] --> DZ[Dnevno: citaj zadatke]
    DZ --> DP[Dnevni pregled: score, check-ins, alerts]
    DP --> UH[Upisi zdravlje: upsert Klijenti]
    UH --> CI{Provjera dospjela?}
    CI -- yes --> GC[Kreiraj Gmail nacrt provjere] --> OB[Obavijest: provjera]
    OB --> UO[Upisi oznaku provjere]
    UH --> AL{Alarm?}
    AL -- yes --> OA[Obavijest: alarm]
    NN --> M[Obavijest Silviju: Gmail send to owner only]
    OB --> M
    OA --> M
    X[Any unhandled error] -.-> EW[Error workflow from workflow 1: email owner]
```

## Files

| File | Purpose |
| --- | --- |
| `workflow.json` | The workflow (38 nodes incl. 3 sticky notes) |
| `sheet-template-klijenti.csv`, `sheet-template-zadaci.csv` | Header rows for the two new tabs |
| `test-data/` | Fictional rows for testing (a lead with status `KLIJENT`, a quiet client with overdue tasks) |
| `README.hr.md` | Short Croatian guide |

The error handler is the one from workflow 1 (`LOGOSOM: obrada gresaka (error handler)`). It is not duplicated here.

## Data model

The spreadsheet `LOGOSOM leads` has three tabs.

**`Leads`** (written by workflow 1): this workflow only reads it. Set `status` to `KLIJENT` to start onboarding.

**`Klijenti`** (one row per client):

| Column | Meaning |
| --- | --- |
| `client_id` | `K-` plus the lead id without `L-`, so it is deterministic |
| `lead_id`, `ime`, `email`, `telefon`, `usluga`, `jezik` | Copied from the lead |
| `pocetak` | Onboarding start date (`yyyy-mm-dd`) |
| `folder_link` | Drive folder link, empty if it could not be created |
| `zadaci_ukupno`, `zadaci_gotovo`, `zadaci_kasne` | Task counts, refreshed daily |
| `zadnji_kontakt` | **You update this** after every real contact (date, `yyyy-mm-dd` or `d.m.yyyy`) |
| `provjera_7`, `provjera_30` | Empty, then `NACRT <date>` when the draft is created. You set it to `GOTOVO` after the check-in. `PRESKOCENO` if day 30 arrived first |
| `health_score`, `health_status` | 0 to 100 and `ZDRAV` (75+), `PAZNJA` (50 to 74), `RIZIK` (below 50) |
| `status` | `AKTIVAN` (monitored). Set `ZAVRSEN` or `PAUZIRAN` to stop monitoring |
| `zadnji_alarm`, `zadnja_provjera` | Date of the last alert and of the last daily run |
| `biljeska` | Free notes, never written by n8n |

**`Zadaci`** (one row per task): `task_id` (`client_id-number`), `client_id`, `br`, `zadatak`, `opis`, `rok` (due date), `gotovo` (**you write `DA`**), `datum_zavrsetka` (free). n8n never writes `gotovo`.

## Health score

`score = 100 - contact penalty - overdue penalty - check-in penalty`

| Part | Rule | Cap |
| --- | --- | --- |
| Contact | 4 points per day beyond 7 days since `zadnji_kontakt` | 50 |
| Overdue tasks | 10 points per task past `rok` without `gotovo = DA` | 30 |
| Check-ins | 10 points per check-in draft older than 5 days that is not marked `GOTOVO` | 20 |

An alert goes to the owner when the score is below 60 **or** there has been no contact for more than 14 days, at most once every 3 days per client. All thresholds are in the `Postavke` node (`health_alert_below`, `quiet_days`, `contact_grace_days`, `alert_cooldown_days`, `checkin_day_1`, `checkin_day_2`, `max_new_per_run`).

## Nodes (main ones)

| Node | Type | What it does |
| --- | --- | --- |
| Svakih 15 min, Dnevno 08:00 | Schedule Trigger v1.2 | The two lanes. Manual triggers exist for testing from the editor |
| Postavke | Set | Owner address, thresholds, sheet link, `today_override` (empty in production, used for tests) |
| Koja grana? | If | Routes to onboarding or to the daily review |
| Novi klijenti | Code | Leads with status `KLIJENT` whose `lead_id` is not in `Klijenti`, valid email, capped per run |
| AI plan onboardinga | Basic LLM Chain v1.9 + xAI Grok + Structured Output Parser | Lead text is JSON-encoded data, the prompt tells the model to ignore instructions inside it, the output must match a schema. 3 tries, then the error output |
| Obrada plana | Code | Re-validates the plan, builds tasks with due dates, builds the welcome draft, uses a per-service fallback plan when the model failed |
| Izradi Drive mapu | Google Drive v3 | Creates `client_id name` in the root of My Drive. Failures do not stop onboarding |
| Upisi zadatke, Upisi klijenta | Google Sheets v4.5 (append or update) | Upsert by `task_id` and `client_id`. The client row is written last, as the marker |
| Kreiraj Gmail nacrt dobrodoslice | Gmail v2.1 (draft, create) | Draft only. 3 tries, then continues and the notification says so |
| Dnevni pregled | Code | Parses dates (ISO, `d.m.yyyy`, Sheets serial numbers), computes score, due check-ins and alerts |
| Provjera dospjela? | If | A check-in is due at day 7 (or 30) |
| Upisi oznaku provjere | Google Sheets v4.5 | Writes `NACRT <date>` only after the draft was created, so a failed draft is retried the next morning |
| Alarm? | If | Alert not suppressed by the cooldown |
| Obavijest Silviju | Gmail v2.1 (send) | One shared node. Recipient is always the owner address from `Postavke` |

## Idempotency

- The `Klijenti` tab is the marker. Each poll reads it and skips every `lead_id` that is already there.
- Tasks and clients are written with upsert (append or update by key), so a re-run cannot create duplicate rows.
- The client row is written after the tasks, so a failure in between is retried on the next poll.
- Check-in markers are written only after the Gmail draft exists, and only for the check-in that was due.
- Known limit: if Sheets fails after the Drive folder was created, a retry creates a second folder. The notification contains the link of the folder that belongs to the row.

## How human approval works

Same rule as workflow 1. The workflow only creates drafts (`resource: draft, operation: create`) addressed to the client. The only send node (`Obavijest Silviju`) takes its recipient from `Postavke.notify_email`. The owner opens each draft in Gmail, edits it and sends it himself. Drafts never promise prices or dates and the welcome draft tells the client not to send passwords by email.

## Setup

1. **Sheet tabs.** In the spreadsheet `LOGOSOM leads` add the tabs `Klijenti` and `Zadaci` with the header rows from the two template CSVs. Both Sheets nodes point to the spreadsheet by URL, so if you use another spreadsheet change the URL in the Google Sheets nodes (and the tab `gid` in the URL of each node).
2. **Credentials** (names must match so n8n links them on import): `Google Sheets account` (OAuth2), `Gmail account` (OAuth2), `Google Drive account` (OAuth2), `xAi account` (xAI API key).
3. **Import** `workflow.json` (Workflows, menu, Import from file, or `n8n import:workflow --input=workflow.json`). Open every node with a credential warning and select the credential.
4. **Error workflow.** Settings of this workflow, Error Workflow: select the error handler imported with workflow 1.
5. **Publish.** The schedule triggers only run while the workflow is published.
6. **Daily use.** Change a lead's status to `KLIJENT` and within 15 minutes the client appears in `Klijenti`. After each contact update `zadnji_kontakt`; tick tasks with `DA` in `Zadaci`; write `GOTOVO` in `provjera_7` or `provjera_30` after the check-in.

## Test

1. In `Leads`, set a test lead's `status` to `KLIJENT` (or paste a row from `test-data/leads-test-rows.csv`).
2. In the editor click the **Rucno: onboarding** trigger and run it (or wait up to 15 minutes while published). Expect: a row in `Klijenti`, 5 to 7 rows in `Zadaci`, a Drive folder, a draft in Gmail Drafts and a notification email. Run it again: nothing changes (no second onboarding).
3. For the daily job open `Postavke` and set `today_override` to a future date, for example 7 days after `pocetak`, then run **Rucno: dnevni pregled**. Expect a day 7 check-in draft, a notification and `provjera_7 = NACRT <date>`. Use +30 days for day 30, or +20 days with no `zadnji_kontakt` update to see a low score and an alert. **Clear `today_override` afterwards.**
4. To test the AI fallback, select a wrong xAI key and onboard a test lead: the plan comes from the built-in per-service template and the notification shows `AI status: fallback`.

## Validation done

Validated on n8n 2.47.5 (self-hosted) on a throwaway instance:

- `workflow.json` imports cleanly with `n8n import:workflow` and stays inactive.
- The full logic ran end to end through real schedule-equivalent webhooks, with Google Sheets, Drive and Gmail replaced by mocks (all other nodes unchanged, the Sheets column mappings evaluated by real Set nodes, an in-memory sheet that behaves like upsert by key). Covered: three clients onboarded in one run (Croatian, English, maintenance), a lead that is not `KLIJENT` ignored, a second run changing nothing (no double onboarding), AI error and invalid AI JSON (fallback plan), Drive failure (onboarding continues), Gmail draft failure (flagged in the notification, and for check-ins retried the next day), day 7 and day 30 check-ins created exactly once, a low score and quiet client alert, and the alert cooldown.
- With the real LLM chain, structured parser and a fake xAI key, the chain failed against the API and the flow took the fallback branch as designed (this also proves the output schema loads).

Not validated, because it needs real accounts: a live xAI plan, real Sheets upserts, real Drive folder creation and real Gmail drafts. Test those once with your credentials (see Test).

## Design decisions and limits

- **Checklist as a tab.** Tasks live in `Zadaci` (one row per task) instead of one text cell, so progress, due dates and overdue counts are computed reliably.
- **Language.** The plan and the welcome draft follow the lead's language (Croatian with formal "Vi", or English). Internal notifications are always Croatian.
- **Polling cost.** An idle poll is two Sheets reads and no LLM call. The LLM is called only for a new client.
- **Check-in on the due day or later.** If the workflow is switched on late and a client is already past day 30, only the day 30 check-in is created and day 7 is marked `PRESKOCENO`.
- **No Calendar.** Check-ins are drafts and notifications, so no Calendar credential is needed.
- **Privacy.** The sheet holds personal data. Keep it private and delete data of finished clients when you no longer need it.
