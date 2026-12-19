# Praćenje poslanih ponuda i automatski podsjetnici (n8n + Gmail Skice + Google tablica)

![Arhitektura workflowa: 09. Praćenje poslanih ponuda i automatski podsjetnici](../docs/screenshots/09-quote-followup-pipeline.png)

## Kako radi
Male i srednje tvrtke (PVC i ALU stolarija, solari, dizalice topline, adaptacije, bravarija, projektanti i B2B usluge) svakodnevno šalju ponude vrijedne od 1.500 do 50.000+ EUR iz Gmaila, a u gužvi zaborave provjeriti što je s njima.

Ovaj sustav prati svaku poslanu ponudu u jednoj Google tablici (`Quote_Pipeline`) i automatski priprema personalizirane **Gmail Skice** na **Dan 3**, **Dan 7** i **Dan 14**. Sustav nikada ne šalje poruke klijentima sam od sebe: vlasnik ujutro pregleda spremne nacrte i jednim klikom potvrdi slanje.

### Četiri povezana toka
1. **Tok A: Prijem i evidencija ponude**
   - Pokreće se putem Webhooka (`POST /quote-intake`) ili automatski kad u Gmailu označite poslanu poruku oznakom `Ponuda`.
   - Uređuje sva polja (`quote_id`, `client_name`, `client_email`, `company`, `service_description`, `amount_eur`, `sent_date`, `status`, `followup_stage`, `renewal_date`, `thread_id`), provjerava ispravnost email adrese, uklanja duplikate i ažurira tablicu `Quote_Pipeline`.
2. **Tok B: Prepoznavanje odgovora i automatsko zaustavljanje**
   - Svaka 2 sata (ponedjeljak do subote, 07:00 do 20:00, Europe/Zagreb) provjerava je li klijent odgovorio u Gmailu (prema `thread_id` ili email adresi).
   - Čim stigne odgovor, sustav sam postavlja `status = Replied` i `stop_followups = true`, bilježi vrijeme odgovora i odmah javlja vlasniku. Tako se nikada neće pripremiti neugodan podsjetnik klijentu koji je već odgovorio.
3. **Tok C: Dnevni sustav podsjetnika (ponedjeljak do petka u 08:30, Europe/Zagreb)**
   - **Dan 3 (faza 1):** Prijateljska provjera ("Jeste li stigli pogledati ponudu?") -> stvara Gmail Skicu i upisuje `followup_stage = 1`.
   - **Dan 7 (faza 2):** Pojašnjenje i ponuda kratkog razgovora od 10 minuta -> stvara Gmail Skicu i upisuje `followup_stage = 2`.
   - **Dan 14 (faza 3):** Pristojno zatvaranje ponude bez pritiska (ostavlja vrata otvorena) -> stvara Gmail Skicu, upisuje `followup_stage = 3` i postavlja `status = Stale`.
   - **Upozorenje za veće ponude:** Ako je ponuda vrijedna **3.000 EUR ili više** i nema odgovora do Dana 7 ili Dana 14, sustav odmah šalje prioritetnu obavijest vlasniku (Slack, WhatsApp webhook ili interni kanal) s točnim iznosom u eurima.
   - **Godišnji podsjetnik za B2B obnove:** Za zaključene poslove (`status = Won`) kojima datum obnove (`renewal_date`) stiže za 30 dana, sustav priprema Gmail Skicu za obnovu suradnje.
4. **Tok D: Jutarnji pregled za vlasnika (ponedjeljak do petka u 08:45, Europe/Zagreb)**
   - Šalje jedan kratak jutarnji sažetak s brojem nacrta koji čekaju u Gmail Skicama, ukupnom vrijednošću aktivnih ponuda u eurima, prioritetnim ponudama bez odgovora i novim odgovorima klijenata. Sadrži i ručni pokretač za brzu demonstraciju.

## Sigurnost i pouzdanost
- **Potpuna kontrola vlasnika:** Svi podsjetnici klijentima spremaju se isključivo kao **Gmail Skice**. Ništa ne izlazi bez vaše potvrde.
- **Zaustavljanje čim klijent odgovori:** Tok B automatski prekida podsjetnike u trenutku kad stigne odgovor.
- **Stabilni predlošci bez dodatnih troškova:** Sustav radi potpuno predvidljivo i pouzdano bez dodatnih mjesečnih naknada za vanjske servise.
- **Bez upisanih lozinki:** Sve vjerodajnice i postavke čitaju se iz n8n okruženja (`QUOTE_PIPELINE_SHEET_ID`, `OWNER_EMAIL`, `OWNER_ALERT_WEBHOOK_URL`, `SENDER_NAME`, `SENDER_COMPANY`).

## Datoteke u mapi
- `workflow.json` : Potpuni n8n workflow s 38 čvorova (34 radna čvora i 4 grupirane bilješke)
- `../docs/screenshots/09-quote-followup-pipeline.png` : Dijagram arhitekture visoke rezolucije (2x DPI)
- `README.md` : Dokumentacija na engleskom jeziku
- `README.hr.md` : Dokumentacija na hrvatskom jeziku
- `test-data/sheet-template-quote-pipeline.csv` : Predložak Google tablice s realnim hrvatskim primjerima (PVC stolarija, solari, adaptacija, bravarija, godišnje održavanje)
- `test-data/quote-pipeline-schema.json` : Shema stupaca i dopuštenih statusa
- `test-data/payload-01-new-quote-pvc.json` : Primjer unosa za PVC i ALU stolariju (6.850 EUR)
- `test-data/payload-02-high-value-solar.json` : Primjer veće ponude za solarnu elektranu (16.900 EUR)
- `test-data/payload-03-invalid-missing-email.json` : Neispravan unos za testiranje HTTP 400 provjere

## Postavljanje (5 minuta)
1. Uvezite `test-data/sheet-template-quote-pipeline.csv` u Google Sheets i nazovite list `Quote_Pipeline`.
2. U n8n postavkama unesite varijable okruženja:
   - `QUOTE_PIPELINE_SHEET_ID` (ID vaše Google tablice)
   - `OWNER_EMAIL` (email za dojave odgovora i jutarnji pregled u 08:45)
   - `OWNER_ALERT_WEBHOOK_URL` (adresa za prioritetne obavijesti za ponude >= 3.000 EUR)
   - `SENDER_NAME` i `SENDER_COMPANY` (potpis u nacrtima poruka)
3. Uvezite `workflow.json` u n8n i spojite **Gmail OAuth2** i **Google Sheets OAuth2** račune.
4. U Gmailu napravite oznaku `Ponuda` (ili šaljite ponude putem Webhooka `POST /webhook/quote-intake`).
5. Pokrenite ručni okidač u Toku D da provjerite jutarnji sažetak, zatim uključite workflow.
