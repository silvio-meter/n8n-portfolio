#!/usr/bin/env bash
# SEO spam with links and keywords, no honeypot. Expected: HTTP 422 {ok:false, reason:too_many_links}, nothing stored, no AI call.
# Usage: N8N_URL=http://localhost:5678 bash 05-spam-seo-ponuda.sh   (use /webhook-test/ while the workflow is open in the editor and listening)
URL="${N8N_URL:-http://localhost:5678}/${WEBHOOK_PATH:-webhook}/logosom-lead-intake"
curl -sS -i -X POST "$URL" \
  -H "Content-Type: application/json" \
  --data-binary @- <<'JSON'
{
  "name": "SEO Expert",
  "email": "seo@example.org",
  "message": "We offer SEO packages and link building. Check https://spam.example.org/a and https://spam.example.org/b and https://spam.example.org/c to rank your website on first page.",
  "page": "https://logosom.hr/kontakt"
}
JSON
