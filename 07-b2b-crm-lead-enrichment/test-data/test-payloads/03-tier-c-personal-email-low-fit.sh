#!/usr/bin/env bash
# Test 03: Personal email / low-fit lead (Tier C expected)
# Expected: free email detected, score capped at <= 45, Tier C, logged to Sheets as NURTURE_OR_SKIP, no Slack, no Gmail Draft.
set -euo pipefail
WEBHOOK_URL="${N8N_LEAD_WEBHOOK_URL:-http://localhost:5678/webhook-test/b2b-lead-enrichment}"

curl -sS -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "Ivan Demo",
    "email": "ivan.demo@gmail.com",
    "company_name": "",
    "company_url": "",
    "role_title": "Freelancer",
    "team_size": 1,
    "region": "EU",
    "source": "contact_form",
    "notes": "Just checking what tools you use for automation.",
    "honeypot": ""
  }' | python3 -m json.tool
