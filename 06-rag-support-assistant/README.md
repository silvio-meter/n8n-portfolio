# RAG Knowledge Base & Support Ticket Triage Assistant (n8n + Supabase pgvector)

A production-oriented Retrieval-Augmented Generation (RAG) workflow in n8n that indexes help-center documentation into Supabase `pgvector`, retrieves relevant excerpts for incoming support tickets, classifies urgency and category, verifies citations in code, and creates a human-reviewed Gmail Draft reply instead of auto-sending to customers.

I built this workflow to solve the biggest failure mode of AI support bots: fluent hallucinations and invented help links. Retrieval, structured JSON triage, strict URL verification, and a deterministic no-hallucination fallback all live in one transparent workflow.

![status](https://img.shields.io/badge/n8n-2.x-orange) ![nodes](https://img.shields.io/badge/nodes-37-blue) ![vector-db](https://img.shields.io/badge/Supabase-pgvector-3ecf8e)

![Workflow architecture: 06. RAG Knowledge Base & Support Ticket Triage Assistant](../docs/screenshots/06-rag-support-assistant.png)

## What it does

Both branches share a single central **Settings** node (Supabase URL, embedding model, chunk size and overlap, `match_threshold`, `match_count`, `min_confidence`, Google Sheet URL, and owner alert email) and include manual test triggers with sample payloads.

### Branch A: Idempotent Knowledge Base Ingestion
1. **Receives a Markdown article** via webhook (`POST /rag-kb-ingest`) or manual test trigger (`doc_id`, `title`, `category`, `source_url`, `content_markdown`).
2. **Validates and chunks** the document in JavaScript along paragraph and sentence boundaries with configurable overlap (default 900 chars, 150 overlap) and computes a deterministic content hash.
3. **Upserts metadata** into `kb_documents` and **deletes stale chunks** for that `doc_id` from `kb_chunks` so re-ingesting an updated article never leaves duplicate or outdated vectors behind.
4. **Embeds each chunk** via the OpenAI Embeddings API (`text-embedding-3-small`, 1536 dims) and inserts the vectors into Supabase `pgvector`.

### Branch B: Support Ticket Triage & Human-in-the-Loop RAG Draft
1. **Validates and screens spam** via webhook (`POST /rag-support-ticket`) or manual trigger. Filled `honeypot` fields and obvious spam are silently dropped with HTTP 200 before touching any paid API.
2. **Embeds the ticket query** (`subject + message`) and calls the Supabase RPC function `match_kb_chunks` with configurable `match_threshold` (default `0.72`) and `match_count` (default `5`).
3. **Builds a prompt-injection-resistant context** wrapping customer text strictly as untrusted JSON data alongside the numbered KB excerpts.
4. **Runs LLM triage and drafting** (xAI Grok + Structured Output Parser) returning strict JSON: `category`, `urgency`, `confidence`, `needs_escalation`, `cited_sources[]`, `summary`, and `draft_reply`.
5. **Enforces deterministic safety guardrails in code** (`Validate RAG Output`):
   - Strips any URL from `cited_sources` that did not actually come back from Supabase `match_kb_chunks` (zero hallucinated links).
   - If retrieval returned 0 chunks, the LLM errored, citations are empty, or `confidence < min_confidence` (default `0.65`), forces `needs_escalation = true` and replaces the reply with a safe, honest holding draft.
6. **Logs every ticket idempotently** to Google Sheets (`Tickets` tab, upsert by `ticket_id`).
7. **Creates a Gmail Draft** addressed to the customer with verified documentation links appended. **Never auto-sends to customers.**
8. **Sends an owner-only escalation email** (`owner@example.com`) whenever `urgency = high` or `needs_escalation = true`.

## Flow

```
Webhook / Manual Trigger -> Settings -> Route Branch
  Branch A (KB Ingest):
    Validate & Chunk Doc -> Doc Valid? (no -> 400)
      -> Upsert KB Document -> Delete Stale Chunks -> Split Into Chunks
      -> Embed KB Chunk -> Prepare Chunk Row -> Insert KB Chunks
      -> Ingest Summary -> Respond 200

  Branch B (Support Ticket):
    Validate & Spam Filter -> Ticket Valid? (no -> Rejected)
      -> Embed Ticket Query -> Match KB Chunks (RPC) -> Build RAG Context
      -> RAG Triage & Draft (xAI Grok + Structured Output Parser)
      -> Validate RAG Output (URL filter + no-hallucination fallback)
      -> Upsert Ticket (Google Sheets) -> Create Gmail Draft
      -> Needs Escalation? (yes -> Alert Owner Gmail) -> Respond 200
```

## Files included

- `workflow.json`: Importable n8n 2.x workflow (37 nodes including 3 sticky notes, zero hardcoded secrets).
- `supabase-schema.sql`: SQL setup for `pgvector`, `kb_documents`, `kb_chunks` with HNSW cosine index, `match_kb_chunks` RPC, and RLS rules.
- `test-data/kb-articles.json`: 4 realistic SaaS help-center articles (billing/invoices, custom domain DNS/SSL, SAML SSO/2FA, API webhooks/rate limits).
- `test-data/sheet-template-tickets.csv`: Google Sheets `Tickets` tab header and 2 sample rows.
- `test-data/test-payloads/`: 4 `curl` test scripts covering normal KB-answerable tickets, urgent escalations, out-of-scope fallback, and honeypot spam filtering.

## Setup

1. **Supabase**: Open your Supabase SQL Editor and run `supabase-schema.sql`. Copy your project URL and `service_role` key.
2. **Google Sheets**: Create a spreadsheet with a tab named `Tickets` and import `test-data/sheet-template-tickets.csv`.
3. **Import `workflow.json`** into n8n 2.x.
4. **Configure Credentials** (replace placeholders):
   - `Supabase Service Key` (Header Auth: `apikey` or `Authorization: Bearer <service_role_key>`; note: Supabase REST requires `apikey` and `Authorization` headers, so add both or use n8n's Supabase / Header Auth credential).
   - `OpenAI Embeddings API` (Header Auth: `Authorization: Bearer <OPENAI_API_KEY>`).
   - `xAI account` (xAI API key for Grok).
   - `Google Sheets account` and `Gmail account` (OAuth2).
5. **Edit the `Settings` node**: Set `supabase_url`, `sheet_url`, and `owner_email`.
6. **Seed the Knowledge Base**: POST each object from `test-data/kb-articles.json` to `/webhook-test/rag-kb-ingest` (or click Execute on `Manual: Test KB Ingest`).
7. **Run the 4 test scripts** in `test-data/test-payloads/` and verify:
   - Test 01 creates a cited Gmail Draft and logs `ai_status = ok`.
   - Test 02 creates a Gmail Draft and sends an owner escalation alert.
   - Test 03 triggers `fallback_no_kb_match` and writes a safe holding draft.
   - Test 04 returns `{"ok": true}` silently without creating a row or draft.

## Cost and safety notes

- Embedding 4 help articles and 100 tickets with `text-embedding-3-small` costs under 0.01 USD.
- Each triaged ticket uses 1 embedding call + 1 LLM call (skipped completely for honeypot/spam).
- Human-in-the-loop by design: Gmail Drafts ensure an agent reviews every outgoing customer reply before hitting Send.
