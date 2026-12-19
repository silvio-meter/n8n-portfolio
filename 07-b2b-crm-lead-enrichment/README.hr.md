# B2B CRM obogaćivanje leadova, ICP bodovanje i usmjeravanje (n8n + HubSpot + Slack)

Produkcijski B2B Revenue Operations workflow u n8n-u koji validira i deduplicira ulazne leadove, prikuplja žive signale s web stranice firme, boduje ICP fit kombinacijom strukturiranog LLM izlaza i determinističkih pravila u kodu, sinkronizira podatke u HubSpot CRM i Google Sheets te usmjerava prioritetne leadove u Slack i Gmail nacrte za ljudski pregled.

Ovaj workflow rješava najčešće probleme B2B lead automatizacije: spam i duplikati zaustavljaju se prije plaćenih API poziva, nedostupan web ili greška modela nikad ne ruše izvršavanje, a prodajni mailovi nikad se ne šalju automatski nego se uvijek spremaju kao Gmail Draft za pregled.

![status](https://img.shields.io/badge/n8n-2.x-orange) ![nodes](https://img.shields.io/badge/nodes-35-blue) ![crm](https://img.shields.io/badge/HubSpot-CRM%20v3-ff7a59) ![human-in-the-loop](https://img.shields.io/badge/outreach-Samo%20Gmail%20Draft-16a34a)

![Arhitektura workflowa: 07. B2B CRM Lead Enrichment, ICP Scoring & Routing](../docs/screenshots/07-b2b-crm-lead-enrichment.png)

## Što workflow radi

I webhook okidač (`POST /b2b-lead-enrichment`) i ručni testni okidač prolaze kroz jedan središnji **Settings** čvor (`min_icp_score = 70`, `priority_score = 85`, `free_email_domains`, `target_regions`, `excluded_domains`, `slack_channel = #sales-leads`, `sheet_url`, `hubspot_base_url` i `owner_email`).

1. **Validacija i deduplikacija:** Provjerava honeypot polje, format e-mail adrese, besplatne/privatne domene i blokirane domene te generira idempotentni `lead_key`. Provjerava postoji li `lead_key` već u Google Sheetu (`Enriched_Leads`) i odmah vraća HTTP 200 ako je lead već obrađen, bez duplih CRM zapisa i Slack spama.
2. **Otporno prikupljanje signala s weba:** Ako lead ima valjanu web adresu firme, dohvaća naslovnicu uz timeout od 10 sekundi i `continueRegularOutput` zaštitu. Sigurno čisti HTML u običan tekst i izvlači naslov stranice, meta opis, HTTPS status, mobilni viewport tag, tehničke signale (Next.js, WordPress, HubSpot, Stripe, Shopify, Webflow, Intercom) i kontakt/demo linkove.
3. **AI ICP bodovanje s determinističkim zaštitama:** Šalje podatke o leadu i web signale (jasno označene kao nepouzdani ulazni podaci radi obrane od prompt injectiona) na **xAI Grok** uz **Structured Output Parser** koji vraća strogi JSON (`icp_score`, `tier`, `company_summary`, `fit_reasons`, `risk_flags`, `recommended_angle`, `opener_subject`, `opener_body`). JavaScript čvor ograničava bodove za privatne mailove i nedostupne stranice, uklanja neprovjerene URL-ove, strogo primjenjuje pragove iz `Settings` čvora i prelazi na deterministički fallback ako LLM zakaže.
4. **Otporna sinkronizacija u HubSpot CRM i Google Sheets:** Radi upsert kontakta i firme kroz HubSpot CRM v3 API (`continueRegularOutput` tako da pad CRM-a ne prekida zapis u Sheets) te sprema puni zapis u tab `Enriched_Leads` po ključu `lead_key`. Ako su HubSpot ili LLM radili u degradiranom načinu rada, šalje internu obavijest isključivo na `owner@example.com`.
5. **Usmjeravanje po razinama (Human-in-the-Loop):**
   - **Tier A (`icp_score >= 85`):** Šalje sažeti brif u Slack kanal `#sales-leads` + kreira personalizirani **Gmail Draft** za pregled + vraća HTTP 200.
   - **Tier B (`icp_score 70 do 84`):** Kreira personalizirani **Gmail Draft** (bez Slack buke) + vraća HTTP 200.
   - **Tier C (`icp_score < 70`):** Upisuje lead u Sheets sa statusom `NURTURE_OR_SKIP` (bez Slack poruke i bez nacrta) + vraća HTTP 200.

## Sigurnost i pouzdanost

- **Nula automatski poslanih mailova leadovima:** Svi Gmail čvorovi prema leadovima koriste isključivo `resource: "draft"` i `operation: "create"`. Jedini `message: send` čvor šalje internu tehničku obavijest vlasniku na `owner_email`.
- **Obrana od prompt injectiona:** HTML weba i bilješke leada serijaliziraju se kao nepouzdani JSON podaci, a kod naknadno uklanja sve URL-ove koji ne pripadaju provjerenoj domeni firme.
- **Otpornost na greške:** Timeout weba, greška LLM-a, nedostupnost HubSpota ili privremena greška Slacka ne gube podatke jer se svaki lead uredno bilježi u Google Sheets.

## Datoteke u mapi

- `workflow.json`: Gotov n8n 2.x workflow za uvoz (35 čvorova: 30 operativnih + 5 sticky bilješki).
- `test-data/sheet-template-enriched-leads.csv`: Predložak za tab `Enriched_Leads` s 2 realistična demo reda.
- `test-data/test-payloads/`: 4 izvršne `curl` testne skripte:
  - `01-tier-a-saas-lead.sh`: Visokovrijedan B2B SaaS lead (Tier A: Slack brif + Gmail Draft).
  - `02-tier-b-mid-fit-lead.sh`: Umjeren fit B2B agencije (Tier B: samo Gmail Draft).
  - `03-tier-c-personal-email-low-fit.sh`: Privatni mail / slab fit (Tier C: ograničen bod, `NURTURE_OR_SKIP`).
  - `04-spam-honeypot.sh`: Spam prijava s popunjenim honeypot poljem (odmah odbačena s HTTP 200).
- `README.md`: Dokumentacija na engleskom jeziku.

## Postavljanje (5 minuta)

1. Napravi Google Sheet s tabom `Enriched_Leads` i uvezi `test-data/sheet-template-enriched-leads.csv`.
2. Uvezi `workflow.json` u n8n 2.x.
3. Poveži kredencijale umjesto placeholdera:
   - `YOUR_XAI_CREDENTIAL_ID` (xAI API)
   - `YOUR_HUBSPOT_CREDENTIAL_ID` (HTTP Header Auth: `Authorization: Bearer YOUR_HUBSPOT_PRIVATE_APP_TOKEN`)
   - `YOUR_SLACK_CREDENTIAL_ID` (Slack OAuth2)
   - `YOUR_GOOGLE_SHEETS_CREDENTIAL_ID` (Google Sheets OAuth2)
   - `YOUR_GMAIL_CREDENTIAL_ID` (Gmail OAuth2)
4. Otvori čvor **Settings** i unesi `sheet_url`, `slack_channel`, `owner_email` i željene pragove bodovanja.
5. Pokreni **Manual: Test Sample Lead** za brzi test ili izvrši skripte iz `test-data/test-payloads/` prema webhook adresi.
