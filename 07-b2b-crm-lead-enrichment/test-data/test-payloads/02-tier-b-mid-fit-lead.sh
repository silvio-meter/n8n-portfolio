#!/usr/bin/env bash
# Test 02: Moderate-fit B2B agency lead (Tier B expected)
# Expected: icp_score 70 to 84, Tier B, HubSpot upsert, Sheets upsert, Gmail Draft created, no Slack alert.
set -euo pipefail
WEBHOOK_URL="${N8N_LEAD_WEBHOOK_URL:-http://localhost:5678/webhook-test/b2b-lead-enrichment}"

curl -sS -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "Marko Kovacic",
    "email": "marko@adriatic-digital.example.com",
    "company_name": "Adriatic Digital Agency",
    "company_url": "https://example.com",
    "role_title": "Project Manager",
    "team_size": 14,
    "region": "EU",
    "source": "partner_referral",
    "notes": "Exploring CRM cleanup and basic workflow automation for client onboarding next quarter.",
    "honeypot": ""
  }' | python3 -m json.tool
