# n8n portfelj

Pet n8n workflowa spremnih za produkciju, izrađenih za stvarno poslovanje malih firmi, Customer Success i evaluaciju AI modela, uz zajednički globalni workflow za greške. Svaki je izrađen, pokriven testovima i testiran uživo na stvarnoj n8n instanci s Google Sheets i Gmailom.

English version: [README.md](README.md)

## Workflowi

| # | Workflow | Koji problem rješava | Ključne tehnike | Trošak i sigurnost |
|---|---|---|---|---|
| 01 | [Prijem i kvalifikacija upita](01-logosom-lead-intake/) | Upiti s web forme se gube ili kasno dobiju odgovor | Webhook, validacija, honeypot i spam bodovanje, bodovanje upita, upsert u Sheets, obavijest vlasniku | Bez AI troška, bez automatskog odgovora |
| 02 | [Onboarding klijenata](02-client-onboarding/) | Novi klijenti trebaju dosljedan popis koraka | Pretvorba upita u klijenta, zadaci po paketu, idempotentni upserti, praćenje kašnjenja | Bez AI troška, samo nacrti, sažetak vlasniku |
| 03 | [AI eval harness](03-ai-eval-harness/) | Odabir AI modela po osjećaju umjesto po brojkama | Rubrika iz tablice, 3 modela kandidata, determinističke provjere u kodu, slijepi AI sudac, ponderirane ocjene | Tvrdo ograničenje max_cases, samo ručno pokretanje |
| 04 | [3D ispis: narudžbe i red za ispis](04-lume-orders-print-queue/) | Mala radionica ručno prati narudžbe, cijene i vrijeme ispisa | Validacija narudžbi, izračun cijene, dostave i filamenta, red bez duplikata, dnevni pregled | Bez AI troška, mailovi kupcima samo kao nacrti |
| 05 | [Radar oglasa za posao](05-job-ad-radar/) | Ručno pregledavanje oglasa svako jutro | 3 javna API-ja, otpornost na pad izvora, filteri po pojmovima, lokaciji i plaći, bez duplikata | Bez AI troška, najviše 8 linkova, šalje samo vlasniku, šuti kad nema novog |

Zajednički workflow za greške nalazi se u [01-logosom-lead-intake/error-workflow.json](01-logosom-lead-intake/error-workflow.json) i koriste ga svih pet workflowa.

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

## Inženjerski standardi

- **Deterministička validacija**: ulazni podaci provjeravaju se u kodu prije bilo kakvog upisa ili slanja.
- **Idempotentni upserti**: ponovno pokretanje nikad ne stvara duple retke, zadatke ni nacrte.
- **Nema automatskog slanja vanjskim osobama**: kupci, upiti i poslodavci nikad ne dobivaju automatski mail. Poruke nastaju kao Gmail nacrti za ljudsku provjeru, a automatske sažetke dobiva samo vlasnik.
- **Strogo ograničen AI trošak**: AI poziva samo eval harness, uz tvrdo ograničenje broja testova po pokretanju.
- **Globalna obrada grešaka**: svaki workflow je povezan sa zajedničkim workflowom za greške koji obavještava vlasnika.
- **Automatski testovi**: ključna logika pokrivena je testovima, a svaki workflow dolazi s testnim podacima.

## Brzi početak

1. U n8n-u otvori **Workflows > Import from File** i odaberi `workflow.json`. Za zajedničku obradu grešaka prvo uvezi `01-logosom-lead-intake/error-workflow.json`.
2. Napravi veze (credentials) za Google Sheets, Gmail i (za workflow 03) xAI te ih odaberi u čvorovima koji prikazuju `YOUR_..._CREDENTIAL_ID`.
3. Napravi Google tablicu s jednom karticom po CSV datoteci iz mape workflowa (`test-data/*.csv` ili `sheet-template*.csv`), s prvim retkom CSV-a kao zaglavljem.
4. U čvoru s postavkama zamijeni `YOUR_SPREADSHEET_ID` i `owner@example.com` svojim vrijednostima, a u postavkama workflowa postavi `YOUR_ERROR_WORKFLOW_ID`.
5. Prvo pokreni ručni okidač s testnim podacima, provjeri tablicu i inbox, pa tek onda uključi raspored.

Svaka mapa ima vlastiti README.md (engleski) i README.hr.md (hrvatski) s detaljima.

## Licenca

[MIT](LICENSE)
