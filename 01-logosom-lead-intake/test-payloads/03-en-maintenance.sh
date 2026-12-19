#!/usr/bin/env bash
# English lead, website maintenance. Expected: language=en, vrsta_usluge=odrzavanje (with diacritic in the sheet), friendly English draft.
# Usage: N8N_URL=http://localhost:5678 bash 03-en-maintenance.sh   (use /webhook-test/ while the workflow is open in the editor and listening)
URL="${N8N_URL:-http://localhost:5678}/${WEBHOOK_PATH:-webhook}/logosom-lead-intake"
curl -sS -i -X POST "$URL" \
  -H "Content-Type: application/json" \
  --data-binary @- <<'JSON'
{
  "name": "Daniel Foster",
  "email": "daniel.foster@example.com",
  "phone": "+44 20 7946 0000",
  "message": "Hi, we run a small online shop on WordPress and WooCommerce. Our site has become slow and a couple of plugins are outdated. We are looking for someone to take over monthly maintenance and updates. Budget is around 150 EUR per month. Could we set up a short call next week?",
  "source": "contact page"
}
JSON
