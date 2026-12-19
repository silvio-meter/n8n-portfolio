# Obrada upita (LOGOSOM): kratke upute za Silvija

Workflow 1 od 5. Upit s weba stiže na webhook, provjeri se spam, AI ga razvrsta, upiše se u Google tablicu (jedan red po emailu), u Gmailu nastane NACRT odgovora i dobiješ obavijest mailom. **Ništa se ne šalje klijentu bez tebe**: nacrt pregledaš i pošalješ sam.

![Arhitektura workflowa: 01. Prijem i kvalifikacija upita](../docs/screenshots/01-logosom-lead-intake.png)

## Što trebaš napraviti (oko 20 minuta)

**Već napravljeno:**
- Google tablica [LOGOSOM leads](https://docs.google.com/spreadsheets/d/YOUR_SPREADSHEET_ID/edit) s karticom `Leads` i zaglavljem od 19 stupaca (nije dijeljena ni s kim). Oba Sheets čvora već pokazuju na nju.
- Obavijesti idu na tvoju Gmail adresu (čvor `Postavke`, `notify_email`, i error workflow, `sendTo`).
- Sva tri workflowa uvezena u tvoj n8n (Docker), neaktivna. Gmail i Google Sheets pristupi su se pri uvozu sami spojili po imenu; xAI model još čeka (tvoj postojeći pristup se zove "xAi account").

## Što ti preostaje

1. **Podaci za pristup (Credentials) u n8n-u:**
   - `xAI account` (xAI API ključ)
   - `Google Sheets account` (OAuth2)
   - `Gmail account` (OAuth2)
2. **Spoji pristupe.** Otvori svaki čvor koji ima upozorenje (AI model, dva Sheets čvora, Gmail čvorovi) i odaberi gore napravljene pristupe.
3. **Obrada grešaka.** U glavnom workflowu: Settings, Error Workflow, odaberi `LOGOSOM: obrada gresaka (error handler)`.
4. **Aktiviraj (Publish)** glavni workflow. Adresa za upite: `http://localhost:5678/webhook/logosom-lead-intake`

Ako workflowe uvoziš ručno: Workflows, izbornik, Import from file, uvezi `workflow.json`, `error-workflow.json` i, ako želiš, `test-form-workflow.json`. Ili iz terminala:

```bash
n8n import:workflow --input=workflow.json
n8n import:workflow --input=error-workflow.json
n8n import:workflow --input=test-form-workflow.json
```

## Test

```bash
cd test-payloads
bash 01-hr-web-stranica.sh
bash 04-spam-honeypot.sh
bash 05-spam-seo-ponuda.sh
```

Nakon valjanog upita trebaš dobiti: novi red u tablici, nacrt u Gmailu (Drafts) i mail s obavijesti. Spam skripte ne smiju ostaviti ništa.

Ako AI padne (npr. krivi ključ), upit se ipak spremi sa `ai_status = fallback` i općenitim nacrtom, ništa se ne gubi.

## Važno znati

- Dok je n8n na `localhost`, webhook radi samo na tvom računalu. Za pravi logosom.hr treba javni HTTPS URL (n8n Cloud, server ili tunel). Do tada ne diraj logosom.hr, na njemu radi LOGOSOM agent.
- U formu na webu treba skriveno polje `website` (honeypot), vidi `README.md`.
- Tablica sadrži osobne podatke: dodaj na formu napomenu o privatnosti i povremeno briši stare redove.
- Statuse `u razgovoru`, `dobiven`, `izgubljen` upisuješ ručno. Stupac `napomena` n8n nikad ne prepisuje.
