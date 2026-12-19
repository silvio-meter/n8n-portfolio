#!/usr/bin/env bash
# Test 01: High-fit B2B SaaS lead (Tier A expected)
# Expected: icp_score >= 85, Tier A, HubSpot upsert, Sheets upsert, Slack brief to #sales-leads, Gmail Draft created.
set -euo pipefail
WEBHOOK_URL="${N8N_LEAD_WEBHOOK_URL:-http://localhost:5678/webhook-test/b2b-lead-enrichment}"

curl -sS -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "Anna Lind",
    "email": "anna.lind@nordiccloud.example.com",
    "company_name": "NordicCloud Systems",
    "company_url": "https://example.com",
    "role_title": "VP of Operations",
    "team_size": 85,
    "region": "EU",
    "source": "website_demo_form",
    "notes": "We want to automate inbound lead enrichment, ICP scoring, and HubSpot routing for our 12-person sales team.",
    "honeypot": ""
  }' | python3 -m json.tool
