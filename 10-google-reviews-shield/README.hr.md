# Google recenzije i izravna povratna informacija vlasniku (n8n)

![Dijagram workflowa](../docs/screenshots/10-google-reviews-shield.png)

Produkcijski n8n workflow (46 čvorova, bez AI troška) koji lokalnim uslužnim tvrtkama i obrtima donosi više iskrenih Google recenzija, uz zaseban, opcijski kanal za izravnu poruku vlasniku.

## Usklađenost s Google pravilima, ZZP-om, ZEK-om i GDPR-om

Workflow je izrađen u potpunosti u skladu s **Google Maps UGC pravilima (bez filtriranja ocjena / review gatinga)**, **Zakonom o zaštiti potrošača (Omnibus)**, **čl. 50. ZEK-a** i **GDPR-om**:
- **Bez filtriranja ocjena**: svaki klijent dobiva jednak, izravan primarni link za ostavljanje iskrene Google recenzije.
- **Zasebna opcijska poruka vlasniku**: u istoj poruci nalazi se odvojena, jasno označena opcija za izravnu povratnu informaciju vlasniku.
- **Odobreni predlošci i nacrti u Gmailu**: pozivi i jedan podsjetnik nakon 3 dana koriste predložak koji je vlasnik prethodno odobrio, dok se odgovori na izravne primjedbe spremaju isključivo kao **Gmail skice (Drafts)** i nikad se ne šalju automatski.
- **Besplatna odjava jednim klikom**: svaka poruka sadrži link za trenutnu odjavu (`GET /webhook/review-optout?token=...`) koji u tablici upisuje `opt_out = DA`.

## Kako radi (4 cjeline)

1. **Dnevni poziv (10:00 Europe/Zagreb) i prijem završenih poslova (`POST /webhook/review-job-completed`)**
   - Čita završene poslove iz Google tablice `Recenzije` ili prima nove poslove putem webhooka.
   - Provjerava 90-dnevnu zaštitu od duplikata, status odjave i ispravnost email adrese.
   - Šalje jednu preglednu poruku s izravnim linkom na Google recenziju, opcijskim linkom za izravnu poruku vlasniku i linkom za besplatnu odjavu.
2. **Opcijski obrazac za vlasnika (`GET /webhook/direct-feedback`) i odjava (`GET /webhook/review-optout`)**
   - Otvara jednostavan mobilni obrazac za izravnu povratnu informaciju vlasniku ili odmah evidentira odjavu u tablici.
3. **Obrada izravne poruke (`POST /webhook/direct-feedback`)**
   - Sprema komentar u tablicu (`status = direct_feedback_received`), odmah šalje hitnu obavijest vlasniku (email + opcijski Slack/WhatsApp webhook) i priprema **Gmail nacrt** osobnog odgovora.
4. **Jedan podsjetnik nakon 3 dana (11:00) i tjedni pregled (ponedjeljak 08:30)**
   - Šalje najviše jedan podsjetnik (preskače odjavljene i klijente koji su se već javili) te ponedjeljkom šalje tjedni sažetak vlasniku i upisuje ga u karticu `Tjedni_Sazetak`.

## Testni podaci

U mapi `sample-data/` nalaze se predlošci Google tablica (`sheet-template-recenzije.csv` i `sheet-template-tjedni-sazetak.csv`) te primjer webhook poziva (`webhook-job-completed.json`).
