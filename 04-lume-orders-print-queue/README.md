# Lume: Orders & 3D Print Queue (n8n Workflow 4)

A 100% deterministic, zero-token-cost n8n workflow for managing custom 3D-printed product orders (Lume, Osijek) and prioritizing the 3D print queue.

![Workflow architecture: 04. 3D print orders and print queue](../docs/screenshots/04-lume-orders-print-queue.png)

## What it does

The workflow has two branches controlled from a single `Postavke` (Settings) node:

1. **Order Intake & Print Queue Sync** (runs every 15 minutes or manually via `Rucno: obrada narudzbi`):
   - Reads `Katalog`, `Narudzbe`, and `Red_za_ispis` from the Google Sheet **Lume narudžbe i ispis**.
   - Validates every order with `status = NOVA`: checks required customer name, valid email format, active catalog SKU, positive integer quantity, valid delivery method (`osijek_preuzimanje`, `paketomat`, `dostava_adresa`), valid `YYYY-MM-DD` deadline, and required personalization text (`tekst_natpisa`) when the product requires a visual proof.
   - Deterministically calculates item subtotal, shipping fee (0 EUR for Osijek pickup or orders >= 50 EUR, 3.50 EUR for parcel locker, 5.00 EUR for courier), total price, estimated 3D print time (minutes), filament usage (grams), and priority (`HITNO` <= 2 days, `VISOK` <= 5 days, `NORMALAN` > 5 days).
   - Updates `Narudzbe` idempotently by `order_id` and upserts `Red_za_ispis` idempotently by `queue_id` (`Q-<order_id>`), ranking active jobs by priority and deadline.
   - **Approval sync**: if a `CEKA_NACRT` order has `nacrt_odobren = DA`, promotes it automatically to `ODOBRENO` and `SPREMNO_ZA_ISPIS` without creating a duplicate draft.
   - **Customer communication safety**: never auto-sends emails to customers. Creates a Croatian **Gmail draft** in Drafts for review, and sends a single owner summary email to `notify_email`.

2. **Daily Print Queue Digest** (runs daily at 08:00 Europe/Zagreb or manually via `Rucno: dnevni pregled ispisa`):
   - Reads `Narudzbe` and `Red_za_ispis` and calculates total active print time and filament weight.
   - Flags overdue orders (`ZAKASNJENO`), rush deadlines (`HITNO`), orders stuck waiting on proof approval (`>= 2` days), unprocessed `NOVA` orders, and validation errors.
   - Supports `today_override` in `Postavke` (e.g. `2026-12-20`) for deterministic date testing.

## Google Sheet structure

- **Katalog**: `sku, naziv, kategorija, cijena_eur, vrijeme_ispisa_min, filament_g, zahtijeva_nacrt, aktivan, napomena`
- **Narudzbe**: `order_id, datum_narudzbe, kupac, email, telefon, kanal, sku, kolicina, tekst_natpisa, boja, dostava, rok, status, cijena_eur, dostava_eur, ukupno_eur, procijenjeno_min, nacrt_poslan_datum, nacrt_odobren, prioritet, validacija, obradjeno_at, napomena`
- **Red_za_ispis**: `queue_id, order_id, kupac, sku, naziv_proizvoda, kolicina, boja, tekst_natpisa, procijenjeno_min, filament_g, rok, prioritet, redoslijed, status_ispisa, kreirano_at, azurirano_at, napomena`

CSV templates with demo rows are included in `test-data/`.

## Setup

1. Import `workflow.json` into n8n (credentials use placeholders `YOUR_GOOGLE_SHEETS_CREDENTIAL_ID` and `YOUR_GMAIL_CREDENTIAL_ID`).
2. Attach your Google Sheets OAuth2 and Gmail OAuth2 credentials.
3. Set the Error Workflow in Workflow Settings to `LOGOSOM: obrada gresaka (error handler)`.
4. Update `sheet_url` and `notify_email` in `Postavke` if using a different spreadsheet.
5. Keep inactive during testing; publish only when ready for scheduled runs.
