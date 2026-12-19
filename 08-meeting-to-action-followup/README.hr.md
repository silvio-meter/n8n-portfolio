# Meeting-to-Action & Client Follow-up Pipeline (n8n + Notion + Google Sheets + Gmail Drafts + Slack)

Produkcijski n8n workflow za Customer Success, implementacijske i agencijske timove koji iz sirovih transkripata sastanaka (Google Meet, Zoom ili ručni unos) automatski stvara strukturirane bilješke u Notionu, pojedinačne zadatke u Notionu i Google Sheetsu, sažetak s upozorenjem na rizike u Slacku te nacrt follow-up maila u Gmail Drafts.

Ovaj workflow rješava čest operativni problem nakon poziva s klijentima: odluke ostanu zakopane u transkriptu, zadaci nemaju jasne vlasnike ni rokove, a pisanje sažetka oduzima vrijeme. Automatizacija odrađuje svu pripremu, ali poštuje strogo pravilo ljudskog pregleda: klijentu se nikada ne šalje automatski mail, već se uvijek stvara isključivo Gmail Draft.

![status](https://img.shields.io/badge/n8n-2.x-orange) ![nodes](https://img.shields.io/badge/nodes-35-blue) ![notion](https://img.shields.io/badge/Notion-API%202022--06--28-000000) ![human-in-the-loop](https://img.shields.io/badge/follow--up-Gmail%20Drafts%20Only-16a34a)

![Arhitektura workflowa: 08. Meeting-to-Action & Client Follow-up Pipeline](../docs/screenshots/08-meeting-to-action-followup.png)

## Kako radi

I webhook okidač (`POST /webhook/meeting-followup`) i ručni testni okidač prolaze kroz jedan središnji čvor **Settings** (`sheet_url`, `meeting_log_tab`, `action_items_tab`, `NOTION_MEETINGS_DB_ID`, `NOTION_TASKS_DB_ID`, `LLM_API_URL`, `LLM_MODEL`, `slack_channel = #account-updates`, `SLACK_OWNER_ALERT_CHANNEL` te ograničenja transkripta i zadataka).

1. **Prijem i validacija:** Provjerava obavezna polja (`meeting_title` min 3 znaka, `transcript` min 120 znakova), normalizira `meeting_type` (`client` ili `internal`), provjerava format `client_email` adrese i računa deterministički `meeting_key`. Neispravni zahtjevi odmah dobivaju HTTP 400.
2. **Idempotentnost i predobrada transkripta:** Provjerava postoji li `meeting_key` u Google Sheets tabu `Meeting_Log`. Ponovljeni webhook odmah vraća HTTP 200 (`duplicate_skipped`) prije poziva LLM-a, bez duplih Notion stranica, zadataka ili Gmail nacrta. Za nove sastanke uklanja vremenske oznake, prepoznaje govornike, procjenjuje trajanje, izdvaja datume i sigurno skraćuje tekst unutar budžeta tokena (čuvajući početak i završne dogovore).
3. **AI ekstrakcija i deterministički fallback:** Šalje transkript (serijaliziran kao nepouzdani JSON) prema OpenAI-kompatibilnom HTTP Request čvoru (`temperature: 0.2`, strogi JSON) koji izvlači `executive_summary`, `decisions`, `action_items`, `open_questions`, `risk_flags`, `sentiment` (`positive` | `neutral` | `at_risk`) i `followup_email`. Kod naknadno provjerava dozvoljene vrijednosti, uklanja dugačke crtice, postavlja zadani rok na +3 radna dana ako rok nije spomenut i ograničava broj zadataka na 15. Ako LLM zakaže ili vrati neispravan JSON, uključuje se deterministički fallback koji izvlači zadatke i rizike po pravilima, označava `degraded_mode: true` i šalje interno upozorenje vlasniku u Slack.
4. **Sinkronizacija s Notionom i Google Sheetsom:** Stvara stranicu sastanka u Notion bazi sastanaka (Notion API `2022-06-28`), razdvaja `action_items` i za svaki zadatak stvara zasebnu Notion Task stranicu (`Status = To Do`) te upisuje red u tab `Action_Items` u Google Sheetsu.
5. **Usmjeravanje nacrta i Slack sažetak:**
   - **Klijentski sastanak + ispravan `client_email`:** Stvara isključivo **Gmail Draft** (`resource: "draft"`, `operation: "create"`) za ljudski pregled prije slanja.
   - **Interni sastanak ili bez emaila klijenta:** Uredno preskače Gmail Draft (`SKIPPED_INTERNAL` ili `SKIPPED_NO_CLIENT_EMAIL`).
   - **Uvijek:** Radi upsert zapisa u `Meeting_Log` u Google Sheetsu, objavljuje kratak sažetak u Slack kanal `#account-updates` (uz jasnu oznaku eskalacije ako je `sentiment === "at_risk"` ili postoji `high` rizik) i vraća strukturirani HTTP 200 JSON odgovor.

## Sigurnost i pouzdanost

- **Nula automatskog slanja mailova:** U cijelom workflowu ne postoji nijedan čvor za slanje Gmail poruka. Svi follow-up mailovi spremaju se isključivo kao nacrti (Drafts).
- **Obrana od prompt injectiona:** Transkript je zatvoren u polje `untrusted_transcript`, a kod naknadno strogo validira sve izlazne vrijednosti i formate datuma.
- **Otpornost na greške:** Vanjski API čvorovi koriste `continueRegularOutput` pa privremeni ispad Notiona, Slacka ili LLM-a ne gubi zapis sastanka.

## Datoteke u mapi

- `workflow.json`: Gotov n8n 2.x workflow za uvoz (35 čvorova: 30 operativnih + 5 sticky bilješki).
- `test-data/sheet-template-meeting-log.csv`: Predložak za tab `Meeting_Log` s 2 demo reda.
- `test-data/sheet-template-action-items.csv`: Predložak za tab `Action_Items` s 3 demo reda.
- `test-data/notion-schema.json`: Referentna shema za Notion baze (Meetings DB i Action Items DB).
- `test-data/payload-01-client-kickoff.json`: Klijentski onboarding kickoff (Notion + Sheets + Gmail Draft + Slack).
- `test-data/payload-02-internal-standup.json`: Interni tjedni standup (bez Gmail Drafta).
- `test-data/payload-03-at-risk-escalation.json`: Klijentski QBR s rizicima kašnjenja i obnove (eskalacija u Slacku + pažljiv Gmail Draft).
- `test-data/payload-04-invalid-short.json`: Prekratak/neispravan transkript (čisto odbijanje s HTTP 400).
- `README.md`: Dokumentacija na engleskom jeziku.

## Postavljanje (5 minuta)

1. Napravi Google Sheet s tabovima `Meeting_Log` i `Action_Items` te uvezi oba CSV predloška iz `test-data/`.
2. Napravi dvije Notion baze prema `test-data/notion-schema.json` i podijeli ih sa svojom Notion integracijom.
3. Postavi environment varijable u n8n-u: `NOTION_MEETINGS_DB_ID`, `NOTION_TASKS_DB_ID`, `LLM_API_URL`, `LLM_MODEL` i `SLACK_OWNER_ALERT_CHANNEL`.
4. Uvezi `workflow.json` u n8n 2.x i zamijeni placeholder kredencijale (`YOUR_LLM_API_CREDENTIAL_ID`, `YOUR_NOTION_CREDENTIAL_ID`, `YOUR_GOOGLE_SHEETS_CREDENTIAL_ID`, `YOUR_GMAIL_CREDENTIAL_ID`, `YOUR_SLACK_CREDENTIAL_ID`).
5. U čvoru **Settings** upiši `sheet_url` i testiraj ručnim okidačem ili `curl` naredbama iz `README.md`.
