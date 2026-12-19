# Radar oglasa za posao (n8n portfolio workflow 5)

Automatizirani, 100% deterministicki radar remote oglasa za posao u n8n-u (0 AI tokena). Radnim danom u 07:30 (Europe/Zagreb) ili rucnim pokretanjem dohvaca oglase iz tri javna API izvora bez API kljuca, filtrira ih po strogim kriterijima, uklanja duplikate prema Google tablici i salje vlasniku pregled s najvise 8 provjerenih linkova.

![Arhitektura workflowa: 05. Radar oglasa za posao](../docs/screenshots/05-job-ad-radar.png)

## Javni izvori (bez API kljuca, provjeren HTTP 200)
1. **Remotive** (`https://remotive.com/api/remote-jobs?limit=50`)
2. **Jobicy** (`https://jobicy.com/api/v2/remote-jobs?count=50`)
3. **Himalayas** (`https://himalayas.app/jobs/api?limit=50`)

Svaki HTTP Request cvor ima `executeOnce: true`, `alwaysOutputData: true` i `onError: "continueRegularOutput"` pa privremeni pad jednog izvora nikad ne rusi cijelo pokretanje.

## Kriteriji filtriranja i bodovanja (cvor `Postavke`)
- **Ciljane uloge (HR ili EN):**
  - AI deployment i automatizacija (AI deployment, AI automation, workflow automation, n8n, Zapier, RPA)
  - AI evaluacija (AI/LLM evaluation, AI data trainer, RLHF, prompt engineering)
  - Implementacija i onboarding (implementation manager/specialist/consultant, technical/client onboarding, solutions engineer)
  - Customer Success (CSM, Customer/Client Success, Account Management)
- **Tvrda iskljucenja:**
  - Iskljucene tvrtke: `Automattic` (podesivo kroz `excluded_companies`).
  - Frontline korisnicka podrska (Tier 1, helpdesk, technical support specialist/agent, call center).
  - Lokacije koje nisu otvorene za Hrvatsku (US-only, UK-only, Canada-only, Germany-only, APAC/LATAM-only, on-site/hybrid izvan Hrvatske). Prolaze Hrvatska, EU, EMEA, Europe, Worldwide i Anywhere remote.
  - Izricito navedena placa ispod **2.200 EUR neto/mj**. Pragovi u `Postavke`: `min_net_monthly_eur = 2200`, `min_gross_monthly_eur = 3300`, `min_gross_annual_eur = 39600` (uz tecajeve za USD, GBP, CHF, CAD, AUD). Oglasi bez navedene place ostaju u izboru uz oznaku `nije navedena`.
- **Pregled i idempotentnost:**
  - Deduplikacija po `job_key` i kanonskom URL-u (bez `utm_*` parametara) prema kartici `Oglasi`.
  - Najvise `max_per_email = 8` provjerenih linkova po mailu.
  - Ako nema novih oglasa, **ne salje nikakav mail** (svako pokretanje se svejedno biljezi u kartici `Pokretanja`).
  - Mail ide iskljucivo vlasniku (`owner@example.com`). Workflow nikad ne salje prijave niti poruke poslodavcima.

## Struktura Google tablice
Naziv tablice: **Radar oglasa za posao**
- **`Oglasi`**: `job_key`, `datum_pronalaska`, `izvor`, `tvrtka`, `pozicija`, `lokacija`, `placa`, `kategorija`, `ocjena`, `razlog`, `url`, `status`
- **`Pokretanja`**: `run_id`, `datum_vrijeme`, `dohvaceno`, `kandidata`, `novih_poslano`, `greske_izvora`, `napomena`

CSV predlosci zaglavlja nalaze se u mapi `test-data/`.

## Postavljanje i zivi test
1. Uvezi `workflow.json` u n8n (uvozi se neaktivan).
2. Spoji Google Sheets OAuth2 (`YOUR_GOOGLE_SHEETS_CREDENTIAL_ID`) i Gmail OAuth2 (`YOUR_GMAIL_CREDENTIAL_ID`) vjerodajnice.
3. U postavkama workflowa povezi Error Workflow.
4. Pokreni `Rucno: provjeri oglase` (1. pokretanje): dohvaca izvore, biljezi pokretanje u `Pokretanja`, a ako ima novih oglasa upisuje ih u `Oglasi` i salje mail na `owner@example.com`.
5. Pokreni `Rucno: provjeri oglase` jos jednom (2. pokretanje): provjera idempotentnosti (0 novih oglasa, 0 duplikata, 0 mailova).
