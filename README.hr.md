# n8n portfelj

[![Validate](https://github.com/silvio-meter/n8n-portfolio/actions/workflows/validate.yml/badge.svg)](https://github.com/silvio-meter/n8n-portfolio/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Workflows: 8](https://img.shields.io/badge/Workflows-13-2ea44f)
![n8n](https://img.shields.io/badge/n8n-EA4B71?logo=n8n&logoColor=white)

Trinaest n8n workflowa spremnih za produkciju, izrađenih za stvarno poslovanje malih firmi, Customer Success, prodaju i evaluaciju AI modela, uz zajednički globalni workflow za greške. Workflowi 01 do 05 izrađeni su, pokriveni testovima i testirani uživo na stvarnoj n8n instanci s Google Sheets i Gmailom. Workflowi 06 do 13 dolaze s testnim podacima i curl testnim scenarijima.

English version: [README.md](README.md)

## Workflowi

| # | Workflow | Koji problem rješava | Ključne tehnike | Trošak i sigurnost |
|---|---|---|---|---|
| 01 | [Prijem i kvalifikacija upita](01-logosom-lead-intake/) | Upiti s web forme se gube ili kasno dobiju odgovor | Webhook, validacija, honeypot i spam bodovanje, bodovanje upita, upsert u Sheets, obavijest vlasniku | Bez AI troška, bez automatskog odgovora |
| 02 | [Onboarding klijenata](02-client-onboarding/) | Novi klijenti trebaju dosljedan popis koraka | Pretvorba upita u klijenta, zadaci po paketu, idempotentni upserti, praćenje kašnjenja | Bez AI troška, samo nacrti, sažetak vlasniku |
| 03 | [AI eval harness](03-ai-eval-harness/) | Odabir AI modela po osjećaju umjesto po brojkama | Rubrika iz tablice, 3 modela kandidata, determinističke provjere u kodu, slijepi AI sudac, ponderirane ocjene | Tvrdo ograničenje max_cases, samo ručno pokretanje |
| 04 | [3D ispis: narudžbe i red za ispis](04-lume-orders-print-queue/) | Mala radionica ručno prati narudžbe, cijene i vrijeme ispisa | Validacija narudžbi, izračun cijene, dostave i filamenta, red bez duplikata, dnevni pregled | Bez AI troška, mailovi kupcima samo kao nacrti |
| 05 | [Radar oglasa za posao](05-job-ad-radar/) | Ručno pregledavanje oglasa svako jutro | 3 javna API-ja, otpornost na pad izvora, filteri po pojmovima, lokaciji i plaći, bez duplikata | Bez AI troška, najviše 8 linkova, šalje samo vlasniku, šuti kad nema novog |
| 06 | [RAG baza znanja i asistent za support tikete](06-rag-support-assistant/) | Podrška ručno odgovara na ista pitanja i propušta dokumentirane odgovore | n8n, pretraga u Supabase pgvector, nacrt odgovora s izvorima, prag pouzdanosti, eskalacija u Slack | Odgovori samo kao Gmail nacrti, niska pouzdanost ide čovjeku |
| 07 | [B2B obogaćivanje leadova u CRM-u, ICP ocjena i usmjeravanje](07-b2b-crm-lead-enrichment/) | Prodaja troši vrijeme na loše leadove i ručno dopunjuje CRM | Webhook, honeypot, bez duplikata po ključu, signali s weba firme, AI ICP ocjena sa strogim JSON-om i pravilima, upsert u HubSpot, zapis u Google Sheets, usmjeravanje po razini | Rezervna logika bez AI-ja, Slack brif i samo Gmail nacrti, ništa se ne šalje leadovima |
| 08 | [Od sastanka do zadataka i follow-upa klijentu](08-meeting-to-action-followup/) | Odluke i zadaci sa sastanaka se gube | Prijem transkripta, bez duplikata po ključu, AI izdvajanje sa strogim JSON-om, Notion stranice i zadaci, zapis u Google Sheets, Slack sažetak s eskalacijom rizika | Rezervna logika bez AI-ja, follow-up klijentima samo kao Gmail nacrti |
| 09 | [Praćenje poslanih ponuda i automatski podsjetnici](09-quote-followup-pipeline/) | Poslane ponude se zaborave i nitko se ne javi klijentu | Prijem preko webhooka i Gmail oznake, bez duplikata, provjera odgovora svaka 2 sata, podsjetnici za Dan 3, 7 i 14, dojava za vrijedne ponude, praćenje godišnjih obnova, jutarnji pregled vlasniku (38 čvorova) | Bez AI troška, podsjetnici samo kao Gmail nacrti |
| 10 | [Google recenzije i izravna poruka vlasniku](10-google-reviews-shield/) | Uslužne firme teško prikupljaju iskrene Google recenzije redovito i propuštaju izravne povratne informacije | Dnevni raspored i webhook za završene poslove, zaštita od duplikata 90 dana, besplatna odjava (ZEK čl. 50.), jednak poziv na Google recenziju (bez filtriranja ocjena), odvojena opcija za izravnu poruku vlasniku uz dojavu i Gmail nacrt odgovora, jedan podsjetnik, tjedni sažetak (46 čvorova) | Usklađeno s Google Maps UGC pravilima, ZZP-om, ZEK-om i GDPR-om, bez AI troška |
| 11 | [Upiti za nekretnine](11-real-estate-inquiry-router/) | Agencije kasno odgovaraju na upite s portala i gube kupce | 3 ulaza (Njuškalo, Index, web forma), normalizacija, bez duplikata, uparivanje 3 najsličnije aktivne nekretnine, zamjena za prodane nekretnine, Cal.com link za razgledavanje, obavijest agentu, grana za ručnu obradu, Error Trigger (32 čvora) | Bez AI troška, nejasni upiti idu čovjeku |
| 12 | [Tjedni izvještaj za vlasnika](12-weekly-owner-digest/) | Vlasnici malih firmi ne otvaraju dashboarde i propuštaju upozorenja | Ponedjeljkom u 08:00 i demo na 1 klik, 3 paralelna izvora, 6 KPI-jeva s tjednom usporedbom i crvenim zastavicama, HR/EN i EUR/USD, HTML e-mail, Slack ili WhatsApp sažetak, arhiva, Error Trigger (27 čvorova) | Bez AI troška, šalje samo vlasniku |
| 13 | [B2B obogaćivanje leadova, ICP ocjena i HubSpot/Pipedrive sync](13-b2b-lead-enrichment-crm/) | Ulazni B2B leadovi stižu nepotpuni i ručno se usmjeravaju | Webhook (Typeform, Tally, Calendly, Webflow) i demo način, filtriranje jednokratnih i osobnih domena, Apollo ili Clearbit obogaćivanje s rezervom, ICP ocjena 0 do 100, upsert bez duplikata u HubSpot ili Pipedrive, Slack Block Kit dojava za vruće leadove, audit log, Error Trigger (42 čvora) | Rezervna logika bez obogaćivanja, ništa se ne šalje leadovima |

Zajednički workflow za greške nalazi se u [01-logosom-lead-intake/error-workflow.json](01-logosom-lead-intake/error-workflow.json) i može se povezati sa svakim workflowom.

## Pregled workflowa

### [01. Prijem i kvalifikacija upita](01-logosom-lead-intake/)
![01. Prijem i kvalifikacija upita](docs/screenshots/01-logosom-lead-intake.png)

### [02. Onboarding klijenata](02-client-onboarding/)
![02. Onboarding klijenata](docs/screenshots/02-client-onboarding.png)

### [03. AI eval harness (LLM-as-a-Judge)](03-ai-eval-harness/)
![03. AI eval harness (LLM-as-a-Judge)](docs/screenshots/03-ai-eval-harness.png)

### [04. 3D ispis: narudžbe i red za ispis](04-lume-orders-print-queue/)
![04. 3D ispis: narudžbe i red za ispis](docs/screenshots/04-lume-orders-print-queue.png)

### [05. Radar oglasa za posao](05-job-ad-radar/)
![05. Radar oglasa za posao](docs/screenshots/05-job-ad-radar.png)

### [06. RAG baza znanja i asistent za support tikete](06-rag-support-assistant/)
![06. RAG baza znanja i asistent za support tikete](docs/screenshots/06-rag-support-assistant.png)

### [07. B2B obogaćivanje leadova u CRM-u, ICP ocjena i usmjeravanje](07-b2b-crm-lead-enrichment/)
![07. B2B obogaćivanje leadova u CRM-u, ICP ocjena i usmjeravanje](docs/screenshots/07-b2b-crm-lead-enrichment.png)

### [08. Od sastanka do zadataka i follow-upa klijentu](08-meeting-to-action-followup/)
![08. Od sastanka do zadataka i follow-upa klijentu](docs/screenshots/08-meeting-to-action-followup.png)

### [09. Praćenje poslanih ponuda i automatski podsjetnici](09-quote-followup-pipeline/)
![09. Praćenje poslanih ponuda i automatski podsjetnici](docs/screenshots/09-quote-followup-pipeline.png)

### [10. Google recenzije i izravna poruka vlasniku](10-google-reviews-shield/)
![10. Google recenzije i izravna poruka vlasniku](docs/screenshots/10-google-reviews-shield.png)

### [11. Upiti za nekretnine](11-real-estate-inquiry-router/)
![11. Upiti za nekretnine](docs/screenshots/11-real-estate-inquiry-router.png)

### [12. Tjedni izvještaj za vlasnika](12-weekly-owner-digest/)
![12. Tjedni izvještaj za vlasnika](docs/screenshots/12-weekly-owner-digest.png)

### [13. B2B obogaćivanje leadova, ICP ocjena i HubSpot/Pipedrive sync](13-b2b-lead-enrichment-crm/)
![13. B2B obogaćivanje leadova, ICP ocjena i HubSpot/Pipedrive sync](docs/screenshots/13-b2b-lead-enrichment-crm.png)

## Inženjerski standardi

- **Deterministička validacija**: ulazni podaci provjeravaju se u kodu prije bilo kakvog upisa ili slanja.
- **Idempotentni upserti**: ponovno pokretanje nikad ne stvara duple retke, zadatke ni nacrte.
- **Nema automatskog slanja vanjskim osobama**: kupci, upiti i poslodavci nikad ne dobivaju automatski mail. Poruke nastaju kao Gmail nacrti za ljudsku provjeru, a automatske sažetke dobiva samo vlasnik.
- **Kontroliran AI trošak**: AI pozivaju samo workflowi kojima treba (03, 06, 07, 08), uz tvrda ograničenja ili rezervnu logiku bez AI-ja.
- **Globalna obrada grešaka**: svaki workflow je povezan sa zajedničkim workflowom za greške koji obavještava vlasnika.
- **Automatski testovi**: ključna logika pokrivena je testovima, a svaki workflow dolazi s testnim podacima.

## Brzi početak

1. U n8n-u otvori **Workflows > Import from File** i odaberi `workflow.json`. Za zajedničku obradu grešaka prvo uvezi `01-logosom-lead-intake/error-workflow.json`.
2. Napravi veze (credentials) za Google Sheets, Gmail i servise koje pojedini workflow koristi (AI pružatelj za 03, 06, 07 i 08, Supabase za 06, HubSpot za 07, Notion za 08, Slack za 06 do 08) te ih odaberi u čvorovima koji prikazuju `YOUR_..._CREDENTIAL_ID`.
3. Napravi Google tablicu s jednom karticom po CSV datoteci iz mape workflowa (`test-data/*.csv` ili `sheet-template*.csv`), s prvim retkom CSV-a kao zaglavljem.
4. U čvoru s postavkama zamijeni `YOUR_SPREADSHEET_ID` i `owner@example.com` svojim vrijednostima, a u postavkama workflowa postavi `YOUR_ERROR_WORKFLOW_ID`.
5. Prvo pokreni ručni okidač s testnim podacima, provjeri tablicu i inbox, pa tek onda uključi raspored.

Svaka mapa ima vlastiti README.md (engleski) i README.hr.md (hrvatski) s detaljima.

## Kontakt / Suradnja

Trebate prilagođene n8n workflowe, RAG sustave ili CRM automatizaciju za svoj tim?

- Studio: [LOGOSOM](https://logosom.hr)
- LinkedIn: [Silvio Meter](https://www.linkedin.com/in/silviometer/)

## Licenca

[MIT](LICENSE)
