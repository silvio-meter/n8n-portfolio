# Lume: narudžbe i red za ispis (n8n workflow 4)

Potpuno deterministički n8n workflow (0 AI tokena) za obradu personaliziranih Lume 3D narudžbi i vođenje reda za ispis.

![Arhitektura workflowa: 04. 3D ispis: narudžbe i red za ispis](../docs/screenshots/04-lume-orders-print-queue.png)

## Što workflow radi

Workflow ima dvije grane upravljane iz jednog čvora `Postavke`:

1. **Obrada narudžbi i sinkronizacija reda za ispis** (svakih 15 minuta ili ručno preko `Rucno: obrada narudzbi`):
   - Čita kartice `Katalog`, `Narudzbe` i `Red_za_ispis` iz Google tablice **Lume narudžbe i ispis**.
   - Validira svaku narudžbu sa statusom `NOVA`: provjerava ime kupca, ispravan email, aktivan SKU iz kataloga, količinu (>= 1), način dostave (`osijek_preuzimanje`, `paketomat`, `dostava_adresa`), format roka (`YYYY-MM-DD`) i tekst natpisa ako proizvod zahtijeva nacrt.
   - Deterministički računa cijenu proizvoda, dostavu (0 EUR za preuzimanje u Osijeku ili narudžbe od 50 EUR naviše, 3,50 EUR paketomat, 5,00 EUR dostava na adresu), ukupan iznos, procijenjeno vrijeme 3D ispisa (min), filament (g) i prioritet (`HITNO` <= 2 dana, `VISOK` <= 5 dana, `NORMALAN` > 5 dana).
   - Idempotentno ažurira `Narudzbe` po `order_id` i upisuje stavku u `Red_za_ispis` po `queue_id` (`Q-<order_id>`), s determinističkim poretkom (`redoslijed`).
   - **Automatski prijenos odobrenog nacrta**: kad narudžbi u statusu `CEKA_NACRT` upišeš `nacrt_odobren = DA`, iduće pokretanje automatski je prebacuje u `ODOBRENO` i `SPREMNO_ZA_ISPIS` bez stvaranja duplog nacrta.
   - **Sigurnost komunikacije**: kupcima se nikada ne šalje email automatski. Kreira se **Gmail nacrt** u Drafts na pregled, a vlasniku stiže jedan sažetak obrade na `notify_email`.

2. **Dnevni pregled reda za ispis** (svaki dan u 08:00 Europe/Zagreb ili ručno preko `Rucno: dnevni pregled ispisa`):
   - Zbraja aktivne poslove, ukupno vrijeme ispisa i potrošnju filamenta.
   - Izdvaja prekoračene rokove (`ZAKASNJENO`), hitne rokove (`HITNO`), narudžbe koje čekaju odobrenje nacrta 2 ili više dana, neobrađene `NOVA` narudžbe i greške validacije.
   - Podržava `today_override` u čvoru `Postavke` (npr. `2026-12-20`) za jednostavno testiranje datuma.

## Tablica

Google tablica: [Lume narudžbe i ispis](https://docs.google.com/spreadsheets/d/YOUR_SPREADSHEET_ID/edit)
- `Narudzbe`: ulaz i praćenje statusa narudžbi
- `Red_za_ispis`: prioritetni red za 3D ispis (Bambu Studio)
- `Katalog`: cjenik, vrijeme ispisa, filament i pravilo za nacrt

## Brzi test

1. U editoru n8n-a pokreni ručni okidač **Rucno: obrada narudzbi**.
   - `LUME-2026-001` i `LUME-2026-002` prelaze u `CEKA_NACRT` (uz besplatnu dostavu za `LUME-2026-002` i prioritet `HITNO`).
   - `LUME-2026-003` prelazi u `ODOBRENO` i `SPREMNO_ZA_ISPIS`.
   - `LUME-2026-004` dobiva status `GRESKA_VALIDACIJE` (bez reda za ispis i bez Gmail nacrta).
   - U Gmail Drafts nastaju 3 nacrta za kupce, a na `owner@example.com` stiže 1 sažetak.
2. Ponovno pokreni **Rucno: obrada narudzbi**: ne smije nastati nijedan novi red ni nacrt (idempotentnost).
3. Pokreni **Rucno: dnevni pregled ispisa**: stiže sažetak reda za ispis s upozorenjem za prekoračeni rok (`LUME-2026-006`), hitne rokove i čekanje na nacrt (`LUME-2026-005`).
