# Google recenzije uz zaštitu od loših ocjena (n8n)

![Dijagram workflowa](../docs/screenshots/10-google-reviews-shield.png)

Produkcijski n8n workflow koji od svakog završenog posla donosi više Google recenzija s 5 zvjezdica, a nezadovoljne klijente na vrijeme preusmjerava izravno vlasniku prije nego ostave javnu lošu ocjenu.

Umjesto da sve klijente odmah šalje na Google, sustav prvo šalje kratku 1-klik provjeru zadovoljstva (ocjena od 1 do 5). Zadovoljni klijenti (4 ili 5) odmah dobivaju izravan link za Google recenziju. Nezadovoljni klijenti (1, 2 ili 3) dobivaju privatni obrazac za povratnu informaciju (bez Google linka), vlasniku odmah stiže hitna dojava, a u Gmailu se automatski priprema **nacrt osobne isprike** (nikad se ne šalje bez pregleda vlasnika).

Engleska verzija: [README.md](./README.md)

## Kako radi

### 1. Provjera podobnosti, 90-dnevna zaštita od duplikata i 1-klik upitnik
- **Pokretanje:** Svaki dan u 10:00 (`Europe/Zagreb`) čita Google tablicu `Recenzije`, a dodatno postoji i webhook `POST /webhook/review-job-completed` za automatski upis završenog posla iz CRM-a ili programa za račune.
- **Zaštita od spama:**
  - Uzima samo retke sa statusom prazno ili `pending` čiji je `datum_usluge` prije 1 do 3 dana.
  - Provjerava **pravilo 90 dana**: isti klijent (po email adresi) nikada neće dobiti novi upit za ocjenu unutar 90 dana.
  - Poštuje odjavu (`opt_out = DA`).
  - Provjerava ispravnost emaila: ako email nedostaje ili je pogrešan, vlasniku stiže obavijest, a redak dobiva status `needs_check`.
- **1-klik upitnik:** Klijent dobiva kratki email s 5 klikabilnih zvjezdica (1 do 5) i poveznicom za odjavu. Javni Google link se u ovom koraku još ne prikazuje.

### 2. Filter zadovoljstva (Sretan put naspram Zaštite ugleda)
- **Prijem klika:** `GET /webhook/review-rating?job_id=...&token=...&rating=...` provjerava token i dijeli put:
  - **Sretan put (4 ili 5 zvjezdica):** Prikazuje zahvalnu HTML stranicu s velikim gumbom za Google recenziju i u tablicu upisuje `status = happy_sent_google_link`, ocjenu i vrijeme.
  - **Zaštita od loših ocjena (1, 2 ili 3 zvjezdice):**
    - Prikazuje mirnu stranicu isprike s obrascem za privatni komentar (NE prikazuje Google link).
    - Odmah šalje hitnu dojavu vlasniku na email (`OWNER_EMAIL`) i opcijski na Slack, Telegram ili WhatsApp webhook (`OWNER_ALERT_WEBHOOK_URL`, s opcijom `continueOnFail: true`).
    - Priprema **Gmail nacrt (Draft)** osobne isprike i rješenja kako bi se vlasnik mogao javiti u roku od nekoliko minuta.
    - U tablicu upisuje `status = unhappy_owner_alerted`, ocjenu i vrijeme.
  - **Privatni komentar:** `POST /webhook/review-feedback` sprema komentar u stupac `komentar_klijenta` i odmah ga šalje vlasniku na email.
  - **Odjava:** `action=optout` upisuje `opt_out = DA` i prikazuje potvrdu odjave.

### 3. Jednokratni podsjetnik nakon 3 dana i tjedni sažetak
- **Podsjetnik u 11:00:** Pronalazi klijente koji su dobili provjeru prije najmanje 3 dana (najviše 10 dana), nisu kliknuli i nisu odjavljeni. Šalje jedan kratak, pristojan podsjetnik i označava `reminder_sent = DA` tako da se nikad ne ponavlja.
- **Tjedni izvještaj (ponedjeljak 08:30):** Zbraja rezultate zadnjih 7 dana (poslane provjere, podsjetnici, pozitivne 4-5 ocjene, zaštićene 1-3 ocjene, odjave, prosjek), šalje email vlasniku i dodaje redak u karticu `Tjedni_Sazetak`.

## Uključene datoteke

- `workflow.json`: produkcijski n8n 2.x workflow (46 čvorova ukupno: 42 funkcionalna čvora i 4 bilješke, bez pravih ključeva).
- `../docs/screenshots/10-google-reviews-shield.png`: dijagram tijeka rada u visokoj rezoluciji (2x DPI).
- `sample-data/sheet-template-recenzije.csv`: predložak kartice `Recenzije` sa 6 testnih redaka za sve scenarije.
- `sample-data/sheet-template-tjedni-sazetak.csv`: predložak kartice `Tjedni_Sazetak`.
- `sample-data/webhook-job-completed.json`: primjer JSON poruke za `POST /webhook/review-job-completed`.

## Postavljanje

1. Napravi Google tablicu s karticama `Recenzije` i `Tjedni_Sazetak` te uvezi predloške iz mape `sample-data/`.
2. Uvezi `workflow.json` u n8n 2.x i spoji vjerodajnice za **Google Sheets OAuth2** i **Gmail OAuth2**.
3. Postavi varijable okruženja u n8n (ili uredi zadane vrijednosti u čvoru `Settings`): `GOOGLE_SHEET_ID`, `BUSINESS_NAME`, `OWNER_EMAIL`, `GOOGLE_REVIEW_URL`, `WEBHOOK_BASE_URL`, `REVIEW_TOKEN_SALT` i opcijski `OWNER_ALERT_WEBHOOK_URL`.
4. Aktiviraj workflow i testiraj ga s `sample-data/webhook-job-completed.json`.
