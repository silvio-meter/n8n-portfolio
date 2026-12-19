#!/usr/bin/env bash
# Test 03: Low-confidence / out-of-scope ticket (no KB match)
# Expected: ai_status=fallback_no_kb_match (or fallback_low_confidence), needs_escalation=true, safe holding draft with zero hallucinated claims.
set -euo pipefail
WEBHOOK_URL="${N8N_TICKET_WEBHOOK_URL:-http://localhost:5678/webhook-test/rag-support-ticket}"

curl -sS -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "ticket_id": "TKT-TEST-003",
    "customer_name": "Marko Horvat",
    "customer_email": "marko.horvat@example.com",
    "subject": "Air-gapped on-premise Oracle RAC deployment pricing",
    "message": "Do you offer an air-gapped on-premise binary installer certified for Oracle RAC 19c with custom FIPS 140-3 hardware HSM modules, and what is the 5-year site license fee?",
    "honeypot": ""
  }' | python3 -m json.tool
