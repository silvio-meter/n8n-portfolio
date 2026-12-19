#!/usr/bin/env bash
# Test 04: Spam honeypot payload
# Expected: Silent HTTP 200 { "ok": true } without calling OpenAI, Supabase, LLM, Sheets, or Gmail.
set -euo pipefail
WEBHOOK_URL="${N8N_TICKET_WEBHOOK_URL:-http://localhost:5678/webhook-test/rag-support-ticket}"

curl -sS -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "ticket_id": "TKT-SPAM-004",
    "customer_name": "SEO Agency Bot",
    "customer_email": "bot@spam-example.com",
    "subject": "Guaranteed #1 Google ranking",
    "message": "Buy backlinks and guest posts for your domain today.",
    "honeypot": "http://spam-bot-filled-this-hidden-field.example"
  }' | python3 -m json.tool
