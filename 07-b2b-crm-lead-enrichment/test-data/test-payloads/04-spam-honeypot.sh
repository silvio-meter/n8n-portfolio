#!/usr/bin/env bash
# Test 04: Spam submission with filled honeypot field
# Expected: dropped immediately with HTTP 200 (status: ignored), zero Sheets/HubSpot/LLM/Slack calls.
set -euo pipefail
WEBHOOK_URL="${N8N_LEAD_WEBHOOK_URL:-http://localhost:5678/webhook-test/b2b-lead-enrichment}"

curl -sS -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "SEO Bot",
    "email": "promo@spam-blast.example.com",
    "company_name": "Top Rank SEO",
    "company_url": "https://spam-blast.example.com",
    "role_title": "Growth Hacker",
    "team_size": 5,
    "region": "US",
    "source": "website_form",
    "notes": "Buy 10,000 backlinks today!",
    "honeypot": "http://bot-filled-this.example.com"
  }' | python3 -m json.tool
