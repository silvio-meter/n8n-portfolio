#!/usr/bin/env bash
# Croatian lead, new website, medium urgency. Expected: NOVI, vrsta_usluge=web stranica, draft in Croatian (Vi). Run twice to see dedupe (PONOVNI UPIT, broj_upita=2).
# Usage: N8N_URL=http://localhost:5678 bash 01-hr-web-stranica.sh   (use /webhook-test/ while the workflow is open in the editor and listening)
URL="${N8N_URL:-http://localhost:5678}/${WEBHOOK_PATH:-webhook}/logosom-lead-intake"
curl -sS -i -X POST "$URL" \
  -H "Content-Type: application/json" \
  --data-binary @- <<'JSON'
{
  "name": "Marija Horvat",
  "email": "marija.horvat@example.hr",
  "phone": "+385 91 555 0101",
  "message": "Dobar dan, imamo mali obiteljski obrt za čišćenje u Osijeku i trebamo novu web stranicu s kontakt formom i galerijom radova. Nešto do 800 eura bi nam odgovaralo. Stranica nam treba prije proljeća.",
  "page": "https://logosom.hr/kontakt"
}
JSON
