# Onboarding klijenata (LOGOSOM): upute za Silvija

Workflow 2 od 5. Kad lead u tabu `Leads` prebaciš na status `KLIJENT`, workflow u roku 15 minuta: napravi red u tabu `Klijenti`, zadatke u tabu `Zadaci`, Drive mapu, **nacrt** dobrodošlice u Gmailu i javi ti mailom. Svaki dan u 08:00 računa "zdravlje" klijenta, radi nacrt provjere nakon 7 i 30 dana i javlja ti ako klijent utihne. **Klijentu se ništa ne šalje bez tebe**: sve su nacrti, a mailovi idu samo tebi.

![Arhitektura workflowa: 02. Onboarding klijenata](../docs/screenshots/02-client-onboarding.png)

## Već napravljeno

- U tablici `LOGOSOM leads` dodani su tabovi `Klijenti` i `Zadaci` sa zaglavljima.
- Workflow je uvezen u tvoj n8n (neaktivan). Pristupi `Gmail account`, `Google Sheets account` i `Google Drive account` spajaju se sami po imenu, a xAI se zove `xAi account`.

## Što ti preostaje

1. Ako neki čvor ima upozorenje za pristup, otvori ga i odaberi pristup (provjeri i da `Google Drive account` još važi, po potrebi ga ponovno spoji).
2. U Settings ovog workflowa postavi Error Workflow na `LOGOSOM: obrada gresaka (error handler)` (ako nije već postavljeno).
3. Objavi (Publish) workflow. Bez toga se rasporedi ne pokreću.

## Test

1. U `Leads` testnom leadu promijeni `status` u `KLIJENT`.
2. U editoru pokreni okidač **Rucno: onboarding** (ili pričekaj do 15 minuta). Očekuj: red u `Klijenti`, zadatke u `Zadaci`, Drive mapu, nacrt u Gmailu i mail s obavijesti. Ponovno pokretanje ne smije ništa napraviti.
3. Dnevni pregled: u čvoru `Postavke` upiši u `today_override` datum 7 dana nakon početka (npr. `2026-12-15`) i pokreni **Rucno: dnevni pregled**. Očekuj nacrt provjere za dan 7. Za dan 30 upiši datum +30 dana. **Poslije obriši `today_override`.**

## Svakodnevno

- Nakon svakog razgovora s klijentom upiši datum u `zadnji_kontakt` (tab `Klijenti`).
- U tabu `Zadaci` upiši `DA` u stupac `gotovo` kad je zadatak gotov.
- Nakon provjere upiši `GOTOVO` u `provjera_7` ili `provjera_30`.
- Klijenta kojeg ne treba pratiti postavi na status `ZAVRSEN` ili `PAUZIRAN`.

Granice (alarm ispod 60 bodova, 14 dana bez kontakta, razmak alarma 3 dana) mijenjaš u čvoru `Postavke`.
