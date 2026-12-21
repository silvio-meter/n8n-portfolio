# Upiti za nekretnine: brzi odgovor, 3 slične ponude i termin razgledavanja

![Workflow diagram](../docs/screenshots/11-real-estate-inquiry-router.png)

Klijentski n8n workflow paket za hrvatske agencije za nekretnine (LOGOSOM). Automatski preuzima upite kupaca s portala **Njuškalo**, **Index Oglasi** i **web forme agencije**, u roku od nekoliko sekundi šalje personalizirani odgovor s **3 najsličnije aktivne nekretnine** i linkom za odabir termina razgledavanja (**Cal.com**), upisuje upit u Google tablicu i odmah javlja odgovornom agentu.

## Što workflow rješava

- **Nema izgubljenih večernjih i vikend upita:** Njuškalo nema javni API za dolazne poruke kupaca, a klasični CRM sustavi za nekretnine služe za objavu oglasa, ne za brzu obradu upita. Kupac dobiva konkretan odgovor odmah, dok mu je pažnja još na vašoj agenciji.
- **Glatki prijelaz za prodane nekretnine:** Ako je kupac poslao upit za oglas koji je u međuvremenu označen kao `Prodano` ili `Rezervirano`, sustav mu to jasno napiše i odmah ponudi 3 najbliže aktivne alternative po vrsti, lokaciji, cijeni i kvadraturi.
- **Nula duplih odgovora i nula izgubljenih kontakata:** Deduplikacija sprječava dvostruko slanje ako portal ili kupac pošalje upit dvaput isti dan. Nepotpuni e-mailovi bez adrese kupca idu izravno u granu `ZA RUČNU OBRADU` uz hitnu obavijest agentu i klikabilni broj telefona.
- **100% deterministički rad bez troška AI tokena:** Parsiranje i bodovanje sličnosti rade lokalno u n8n Code čvorovima, bez vanjskih LLM poziva i bez rizika od izmišljanja cijena ili nepostojećih nekretnina.

## Kako radi (5 koraka)

1. **Ulaz upita:** Prima e-mailove s Njuškala i Index Oglasa (Gmail Trigger), JSON zahtjeve s web stranice agencije (`POST /real-estate-inquiry`) ili ručni demo uzorak jednim klikom.
2. **Parsiranje i deduplikacija:** Izvlači šifru oglasa, naziv, URL, ime, e-mail, telefon i poruku kupca (uz punu podršku za hrvatske znakove `čćžšđ`). Filtrira bounce i automatske odgovore te provjerava `dedup_key` u kartici `Upiti`.
3. **Validacija i motor za 3 slične nekretnine:** Čita aktivnu ponudu iz kartice `Ponuda_Nekretnina` i boduje sve ostale aktivne nekretnine:
   - Tvrdi filter: isti tip transakcije (`Prodaja` ili `Najam`, nikad ne miješa kupce i najmoprimce).
   - Ista vrsta nekretnine (`Stan`, `Kuća`, `Zemljište`, `Poslovni prostor`): **+35 bodova**.
   - Isti grad: **+30 bodova**, isti kvart: **+15 bodova**.
   - Blizina cijene: unutar +-15% **+25 bodova**, unutar +-25% **+12 bodova**.
   - Blizina kvadrature: unutar +-20% **+10 bodova**.
4. **Odgovor kupcu, evidencija i obavijest agentu:** Šalje responzivan HTML e-mail kupcu s 3 kartice sličnih nekretnina i unaprijed ispunjenim Cal.com linkom za razgledavanje (`Reply-To` vodi izravno na dodijeljenog agenta), bilježi upit u Google tablicu `Upiti` i šalje kratak 10-sekundni sažetak agentu (e-mail + opcionalno Slack ili Telegram).
5. **Obrada grešaka:** Svi vanjski pozivi imaju automatski `retryOnFail` (3 pokušaja s razmakom od 2 sekunde), a ugrađeni `Error Trigger` odmah šalje obavijest administratoru u slučaju trajnog zastoja.

## Što je u mapi

- `workflow.json`: gotov n8n workflow spreman za uvoz (bez upisanih lozinki i ključeva, 5 preglednih sekcija na platnu).
- `sample-data/ponuda_nekretnina.csv`: 15 realističnih oglednih nekretnina (Osijek, Zagreb, Split, Zadar), uključujući prodanu kuću `OS-106` za demo prijelaza na alternative i oglas za najam `OS-105` za provjeru tvrdog filtera.
- `sample-data/upiti_log_template.csv`: točna zaglavlja stupaca za Google tablicu `Upiti`.
- `sample-data/sample_inquiries.json`: 5 testnih scenarija (Njuškalo aktivni stan, Index prodana kuća, Web forma Zagreb, duplikat, nepotpun e-mail bez e-mail adrese).
- `test_workflow.mjs`: automatizirana provjera koja izvršava točan JavaScript kod iz `workflow.json` nad svih 5 scenarija i provjerava ispravnost strukture workflowa.

## Brzi 5-minutni demo scenarij za klijenta

1. Otvorite Google tablicu s uvezenim listovima `Ponuda_Nekretnina` (15 oglasa) i praznim listom `Upiti`.
2. U n8n-u kliknite **Execute Workflow** na čvoru `Rucno: Demo pokretanje`.
3. Pokažite klijentu rezultat u 3 ekrana:
   - U inboxu kupca: profesionalan HTML odgovor za stan `OS-101` s 3 slične ponude u Osijeku i gumbom za odabir termina na Cal.com.
   - U inboxu agenta: kratki 10-sekundni pregled s klikabilnim brojem telefona i popisom alternativa koje je kupac već dobio.
   - U Google tablici `Upiti`: uredan redak s vremenom, izvorom, preporukama i statusom `Odgovoreno`.
4. Pokrenite ručni test još jednom: pokažite da se duplikat zaustavlja na čvoru `Preskoceno (Duplikat)` i kupcu ne odlazi druga poruka.
5. Za tehničku provjeru bez interneta pokrenite u terminalu:
   ```bash
   node test_workflow.mjs
   ```

## Postavljanje kod klijenta (korak po korak)

### 1. Google Sheets
1. Napravite novu Google tablicu s dvije kartice točnih naziva: `Ponuda_Nekretnina` i `Upiti`.
2. Uvezite `sample-data/ponuda_nekretnina.csv` (ili stvarnu ponudu agencije s istim zaglavljima) u `Ponuda_Nekretnina`, a `sample-data/upiti_log_template.csv` u `Upiti`.
3. Kopirajte ID tablice iz URL-a (`/spreadsheets/d/<ID_TABLICE>/edit`).

### 2. Cal.com
1. Otvorite besplatni ili timski Cal.com račun agencije i kreirajte tip termina (npr. `Razgledavanje nekretnine`, 30 min).
2. Kopirajte javni link termina (npr. `https://cal.com/naziv-agencije/razgledavanje`).

### 3. Uvoz i podešavanje u n8n-u
1. Uvezite `workflow.json` u n8n (uvozi se neaktivan).
2. Spojite vjerodajnice za **Gmail OAuth2** (`YOUR_GMAIL_CREDENTIAL_ID`) i **Google Sheets OAuth2** (`YOUR_GOOGLE_SHEETS_CREDENTIAL_ID`).
3. Otvorite čvor **Postavke** i upišite podatke agencije: `agency_name`, `agency_phone`, `agency_email`, `default_agent_name`, `default_agent_email`, `cal_booking_url` i `sheet_id`.
4. Ako agencija želi obavijesti u Slacku ili Telegramu, postavite `enable_slack_alert = true` i upišite `slack_webhook_url`.
5. Ako agencija koristi web formu (WordPress, Elementor, Contact Form 7, WPForms), povežite njezin webhook na produkcijski URL čvora `Webhook: Web forma` (`POST .../webhook/real-estate-inquiry`).
6. U postavkama workflowa (`Settings -> Error Workflow`) odaberite ovaj workflow ili zaseban Error Workflow kako bi se greške odmah slale na admin e-mail.
7. Napravite probni upit i tek nakon potvrde uključite workflow (`Active`).

## Održavanje i cjenovni okvir (LOGOSOM HR)

- **Jednokratno postavljanje i prilagodba:** 700 do 1.500 EUR (ovisno o broju portala, prilagodbi dizajna e-maila i povezivanju s XML feedom ili CRM-om agencije).
- **Mjesečno održavanje (retainer):** 39 do 79 EUR/mj (praćenje rada, brza prilagodba parsera ako Njuškalo ili Index promijene predložak e-maila, dodavanje novih agenata i povremene izmjene predložaka).
