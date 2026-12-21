# Tjedni izvještaj za vlasnika (Weekly Executive KPI Digest)

![Workflow diagram](../docs/screenshots/12-weekly-owner-digest.png)

Automatski ponedjeljni sažetak poslovanja koji vlasniku male ili srednje tvrtke svakog ponedjeljka u 08:00 (Europe/Zagreb) isporučuje 6 ključnih brojki na e-mail (čitanje za 45 sekundi na mobitelu) te po želji kratki 15-sekundni sažetak u Slack ili WhatsApp.

## Što rješava

Vlasnici malih i srednjih tvrtki rijetko otvaraju nadzorne ploče (Looker Studio, Power BI) ili tablice u ponedjeljak ujutro, ali žele odmah znati:
1. **Naplaćeni prihod** (prošli tjedan u odnosu na tjedan prije, postotak promjene)
2. **Novi upiti / leadovi** (broj novih upita, poslane ponude i njihova vrijednost)
3. **Dobiveni poslovi i stopa konverzije (%)**
4. **Dospjeli računi** (broj i ukupan iznos za hitnu naplatu, plus otvoreni računi u roku)
5. **Odrađeni poslovi / narudžbe i kašnjenja**
6. **Nove Google recenzije i prosječna ocjena**

Uz 6 brojki, izvještaj automatski izdvaja **crvene zastavice** samo kada je prijeđen definirani prag (pad prihoda, dospjeli računi, upiti bez odgovora dulje od 48 sati, zakašnjeli zadaci ili pad prosječne ocjene) te predlaže **Top 3 konkretna poteza za ponedjeljak ujutro**. Svaki izvještaj se trajno bilježi u karticu `Arhiva_Izvjestaja` radi praćenja dugoročnog trenda.

## Arhitektura workflowa

1. **Ulaz i postavke**:
   - `Svaki ponedjeljak 08:00` (Schedule Trigger, zona `Europe/Zagreb`).
   - `Rucno: Demo pokretanje` (jedan klik pokreće ugrađeni dvotjedni uzorak bez spajanja Google tablice).
   - Centralni čvor **Postavke**: naziv tvrtke, vlasnik, valuta (`EUR` / `USD`), jezik (`hr` / `en`), pragovi upozorenja, uključivanje kanala (e-mail, Slack, WhatsApp webhook) i ID Google tablice.
2. **3 modularna izvora podataka (paralelno čitanje)**:
   - `Racuni` (uplate, izdani i dospjeli računi; lako se spaja na izvoz iz Minimaxa, Sola ili Stripea).
   - `Upiti_Ponude` (upiti, poslane ponude, dobiveni poslovi i upiti bez odgovora dulje od 48 h).
   - `Operativa_Recenzije` (odrađeni poslovi, zakašnjeli rokovi i nove Google recenzije).
   - Sva tri čitanja imaju `retryOnFail` i zaštitu da prazna kartica ne sruši ostatak izvještaja.
3. **KPI motor i formatiranje**:
   - Sigurna matematika za tjednu usporedbu (dijeljenje s nulom nikad ne vraća `NaN` ni `Infinity`).
   - Prepoznavanje mirnog tjedna (npr. kolektivni godišnji ili praznici) s urednom porukom umjesto praznih postotaka.
   - Mobilni HTML e-mail, plain-text verzija i kratki Slack/WhatsApp sažetak (ispod 1.000 znakova).
4. **Dostava, arhiva i obrada grešaka**:
   - Gmail slanje vlasniku, uvjetni Slack i WhatsApp webhook, automatski upis u `Arhiva_Izvjestaja`.
   - Zasebni `Error Trigger` šalje e-mail alarm s točnim vremenom (`Europe/Zagreb`) i čvorom greške ako ponedjeljni izvještaj ne uspije.

## Sadržaj mape

- `workflow.json`: spreman n8n workflow za izravan uvoz (uvozi se neaktivan).
- `sample-data/racuni_sample.csv`: dvotjedni ogledni računi (plaćeni, otvoreni i dospjeli).
- `sample-data/upiti_ponude_sample.csv`: dvotjedni ogledni upiti, ponude, dobiveni poslovi i 2 upita bez odgovora >48h.
- `sample-data/operativa_recenzije_sample.csv`: dvotjedna operativa, 1 zakašnjeli zadatak i Google recenzije.
- `sample-data/arhiva_izvjestaja_template.csv`: zaglavlja za karticu arhive izvještaja.
- `test_workflow.mjs`: automatizirana provjera strukture, izgleda platna i svih 5 poslovnih scenarija.

## Postavljanje korak po korak (LOGOSOM HR)

### 1. Google Sheets
1. Napravite novu Google tablicu s 4 kartice točnih naziva: `Racuni`, `Upiti_Ponude`, `Operativa_Recenzije` i `Arhiva_Izvjestaja`.
2. Uvezite odgovarajuće CSV datoteke iz mape `sample-data/` (ili povežite postojeće izvoze klijenta s istim stupcima).
3. Kopirajte ID tablice iz URL-a (`/spreadsheets/d/<ID_TABLICE>/edit`).

### 2. Uvoz i podešavanje u n8n-u
1. Uvezite `workflow.json` u n8n.
2. Povežite vjerodajnice za **Google Sheets OAuth2** (`YOUR_GOOGLE_SHEETS_CREDENTIAL_ID`) i **Gmail OAuth2** (`YOUR_GMAIL_CREDENTIAL_ID`).
3. Otvorite čvor **Postavke** i upišite:
   - `company_name`, `owner_name`, `owner_email`, `admin_error_email`
   - `currency` (`EUR`) i `language` (`hr`)
   - `sheet_id` (ID klijentove Google tablice)
   - pragove upozorenja prema veličini tvrtke (`threshold_revenue_drop_pct`, `threshold_overdue_count`, `threshold_overdue_amount`, `threshold_stalled_hours`, `threshold_overdue_tasks`, `threshold_min_rating`)
4. Po želji uključite Slack (`enable_slack = true` + `slack_webhook_url`) ili WhatsApp gateway (`enable_whatsapp_webhook = true` + `whatsapp_webhook_url`).
5. U postavkama workflowa (`Settings -> Error Workflow`) povežite ovaj workflow za obradu grešaka.
6. Testirajte ručno i tek nakon provjere uključite workflow (`Active`).

## 5-minutni demo scenarij za klijenta uživo

1. **Minuta 1 (Problem):** Pokažite klijentu kako vlasnici obično otvaraju 3 različite tablice ili programa da bi vidjeli prihode, upite i kašnjenja.
2. **Minuta 2 (Jedan klik u n8n-u):** U čvoru **Postavke** upišite naziv klijentove tvrtke i njegovu e-mail adresu, zatim kliknite **Execute Workflow** na čvoru `Rucno: Demo pokretanje`.
3. **Minuta 3 (Mobilni e-mail):** Zamolite klijenta da otvori e-mail na mobitelu. Prođite zajedno crvene zastavice na vrhu (3 dospjela računa, 2 upita na čekanju >48h, 1 zakašnjeli posao), 6 KPI kartica i Top 3 poteza za ponedjeljak ujutro.
4. **Minuta 4 (Slack / WhatsApp + arhiva):** Pokažite kratki sažetak iz čvora za formatiranje (<1.000 znakova) i objasnite kako se svaki tjedan bilježi u `Arhiva_Izvjestaja`.
5. **Minuta 5 (Prilagodba):** Objasnite kako se 3 izvorne kartice lako spajaju na njegove stvarne alate (Google Sheets, Minimax/Solo izvoz, CRM, Stripe) bez mijenjanja ostatka sustava.

## Cjenovni okvir (LOGOSOM HR)

- **Jednokratno postavljanje i prilagodba:** 350 do 700 EUR (osnovni Google Sheets + Gmail paket od 350 EUR; spajanje izravnih API-ja, Slacka ili WhatsAppa do 700 EUR).
- **Mjesečno održavanje (retainer):** 29 do 59 EUR/mj (praćenje izvođenja, prilagodba pragova i dodavanje novih pokazatelja).

---

## Upwork Positioning & Setup (International Clients)

- **Target package price:** $500 to $1,000 fixed setup + $100 to $250/month maintenance.
- **Who buys it:** Agency owners, service businesses, e-commerce founders, and B2B teams running on Google Sheets, Stripe, Xero, HubSpot, or Pipedrive who want a 45-second Monday morning executive brief instead of unused dashboards.
- **How to switch to English / USD in 10 seconds:**
  1. Open the **Postavke** node in `workflow.json`.
  2. Set `language = "en"` and `currency = "USD"` (or keep `EUR`).
  3. Update `company_name`, `owner_email`, `sheet_id`, and optional `enable_slack = true` with the client's Slack Incoming Webhook URL.
  4. Replace any of the 3 parallel read nodes (`Racuni`, `Upiti_Ponude`, `Operativa_Recenzije`) with Stripe, Xero, QuickBooks, HubSpot, or Pipedrive nodes mapped to the same field names.
- **Verification:** Run `node test_workflow.mjs` to confirm all structural checks and all 5 automated scenarios (including English/USD mode, division-by-zero protection, quiet-week handling, and error alerts) pass.
