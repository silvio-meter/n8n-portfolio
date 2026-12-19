#!/usr/bin/env bash
# Bot submission that fills the hidden honeypot field 'website'. Expected: HTTP 200 {ok:true} (so the bot learns nothing), nothing stored, no AI call.
# Usage: N8N_URL=http://localhost:5678 bash 04-spam-honeypot.sh   (use /webhook-test/ while the workflow is open in the editor and listening)
URL="${N8N_URL:-http://localhost:5678}/${WEBHOOK_PATH:-webhook}/logosom-lead-intake"
curl -sS -i -X POST "$URL" \
  -H "Content-Type: application/json" \
  --data-binary @- <<'JSON'
{
  "name": "Cheap Traffic Bot",
  "email": "bot@example.net",
  "message": "Great website, we can bring you thousands of visitors every day for a small fee, reply for details",
  "website": "http://spam.example.net"
}
JSON
