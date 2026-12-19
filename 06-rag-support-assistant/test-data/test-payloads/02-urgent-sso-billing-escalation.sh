#!/usr/bin/env bash
# Test 02: Urgent escalation ticket (Team locked out by SAML_009 + duplicate charge)
# Expected: urgency=high, needs_escalation=true, Gmail draft created AND owner escalation alert sent.
set -euo pipefail
WEBHOOK_URL="${N8N_TICKET_WEBHOOK_URL:-http://localhost:5678/webhook-test/rag-support-ticket}"

curl -sS -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "ticket_id": "TKT-TEST-002",
    "customer_name": "David Chen",
    "customer_email": "david.chen@example.com",
    "subject": "URGENT: Entire team locked out with SAML_009 and billed twice",
    "message": "Our whole 40-person team cannot log in since 8am because of Error SAML_009 in Okta SSO. Also we noticed two identical annual charges on our corporate card this morning. Please help immediately.",
    "honeypot": ""
  }' | python3 -m json.tool
