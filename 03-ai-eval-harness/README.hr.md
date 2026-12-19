# AI eval: kratki vodič (HR)

![Arhitektura workflowa: 03. AI eval harness (LLM-as-a-Judge)](../docs/screenshots/03-ai-eval-harness.png)

## Što radi
Ovaj tijek rada uzima testna pitanja iz Google Sheeta, šalje ih na tri AI modela, a četvrti model (sudac) ocjenjuje svaki odgovor po rubrici. Uz to kod provjerava jednostavna pravila (obavezne riječi, zabranjene riječi, duljina, valjan JSON). Rezultati idu u Sheet, a sažetak s rang listom modela stiže e-poštom samo tebi. Ništa se ne šalje nikome drugome.

## Važno: tablice su u Google Sheetu, ne u n8n
Sve što uređuješ (pitanja, rubrika, rezultati) nalazi se u Google Sheetu **LOGOSOM AI eval**, u karticama (tabovima) na dnu:
- `Slucajevi`: testna pitanja (stupac `aktivan` mora biti DA da bi se pitanje koristilo)
- `Rubrika`: kriteriji i težine
- `Rezultati`: jedan redak po pitanju i modelu (puni se sam)
- `Pokretanja`: jedan redak po pokretanju (puni se sam)

U n8n postoji samo sam tijek rada.

## Kako testirati
1. Otvori n8n, tijek rada **LOGOSOM: AI eval (usporedba modela sa sucem)**. Provjeri da je dodijeljen "Google Sheets account", "Gmail account" i "xAi account".
2. U čvoru **Postavke** stavi `max_cases` na 3 za prvi probni put (manji trošak).
3. Klikni **Execute workflow** (ručno pokretanje). Traje nekoliko minuta jer se modeli pozivaju jedan po jedan.
4. Otvori Sheet, tab `Rezultati`: za svako pitanje trebaju biti 3 retka (po jedan za svaki model) s ocjenom, komentarom suca i bilješkom o pravilima.
5. Provjeri e-poštu: stiglo je izvješće "[AI eval] R-...". Tab `Pokretanja` ima isti sažetak.
6. Pokreni ponovno u istoj minuti: broj redaka u `Rezultati` ne smije porasti.
7. Za puni test vrati `max_cases` na 10.

## Trošak
Jedno pokretanje troši oko 6 poziva po pitanju (3 modela i 3 poziva suca). S 10 pitanja to je oko 60 poziva, grubo 0,1 do 0,5 USD. Provjeri model nazive u čvorovima Model A, B, C i Model sudac; ako neki model nije dostupan na tvom računu, redak će imati status `greska`, a ostatak pokretanja se normalno nastavlja.

## Ako nešto ne radi
- Prazni `Rezultati` i pogreška "Nema aktivnih slučajeva": u tabu `Slucajevi` stavi DA u stupac `aktivan`.
- Status `greska` u stupcu `status_odgovora` ili `sudac_status`: model nije odgovorio (naziv modela, ključ ili limit), vidi tekst u stupcu `odgovor` ili `komentar_suca`.
- Google ili Gmail traže ponovnu prijavu: ponovno spoji vjerodajnicu u n8n (Credentials), tijek rada se ne mijenja.
