#!/usr/bin/env bash
# Croatian lead, invoice automation, urgent. Expected: vrsta_usluge=automatizacija, hitnost=visoka.
# Usage: N8N_URL=http://localhost:5678 bash 02-hr-automatizacija-hitno.sh   (use /webhook-test/ while the workflow is open in the editor and listening)
URL="${N8N_URL:-http://localhost:5678}/${WEBHOOK_PATH:-webhook}/logosom-lead-intake"
curl -sS -i -X POST "$URL" \
  -H "Content-Type: application/json" \
  --data-binary @- <<'JSON'
{
  "name": "Ivan Kovačević",
  "email": "ivan.kovacevic@example.hr",
  "message": "Pozdrav, hitno trebamo automatizirati obradu ulaznih računa. Trenutno ih ručno prepisujemo u Excel, a knjigovođa traži sve do kraja mjeseca. Možete li pomoći i koliko bi to otprilike trajalo?",
  "page": "https://logosom.hr/usluge/automatizacija"
}
JSON
