#!/usr/bin/env bash
# Test 01: Normal KB-answerable ticket (Custom Domain + Cloudflare SSL)
# Expected: category=technical, cited custom-domain-dns URL, Gmail draft created, no owner escalation.
set -euo pipefail
WEBHOOK_URL="${N8N_TICKET_WEBHOOK_URL:-http://localhost:5678/webhook-test/rag-support-ticket}"

curl -sS -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "ticket_id": "TKT-TEST-001",
    "customer_name": "Elena Novak",
    "customer_email": "elena.novak@example.com",
    "subject": "Custom domain SSL still pending after DNS update",
    "message": "Hi support, we added the A record (198.51.100.42) and www CNAME in Cloudflare two hours ago with the orange cloud proxy turned on, but our SSL certificate is still stuck on Pending. Can you tell us what to fix?",
    "honeypot": ""
  }' | python3 -m json.tool
