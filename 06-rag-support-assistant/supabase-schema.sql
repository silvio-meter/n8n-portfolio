-- WF6: RAG Knowledge Base & Support Ticket Triage Assistant
-- Target: Supabase (PostgreSQL + pgvector)
-- Embedding model default: OpenAI text-embedding-3-small (1536 dimensions)

-- 1. Enable pgvector extension
create extension if not exists vector;

-- 2. Master table for knowledge base documents (1 row per article)
create table if not exists public.kb_documents (
  doc_id text primary key,
  title text not null,
  category text not null default 'general',
  source_url text not null,
  content_hash text not null,
  chunk_count integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 3. Chunk table storing text slices and embeddings
create table if not exists public.kb_chunks (
  id bigint generated always as identity primary key,
  doc_id text not null references public.kb_documents(doc_id) on delete cascade,
  chunk_index integer not null,
  title text not null,
  category text not null default 'general',
  source_url text not null,
  content text not null,
  embedding vector(1536) not null,
  created_at timestamptz not null default now(),
  unique (doc_id, chunk_index)
);

-- 4. Indexes for fast cosine similarity search and idempotent deletes by doc_id
create index if not exists idx_kb_chunks_doc_id
  on public.kb_chunks (doc_id);

create index if not exists idx_kb_chunks_embedding_hnsw
  on public.kb_chunks
  using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

-- 5. RPC function called by n8n Branch B to retrieve top matching KB chunks
create or replace function public.match_kb_chunks (
  query_embedding vector(1536),
  match_threshold float default 0.72,
  match_count int default 5
)
returns table (
  doc_id text,
  title text,
  source_url text,
  content text,
  similarity float
)
language sql
stable
as $$
  select
    c.doc_id,
    c.title,
    c.source_url,
    c.content,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.kb_chunks c
  where 1 - (c.embedding <=> query_embedding) >= match_threshold
  order by c.embedding <=> query_embedding asc
  limit greatest(1, least(match_count, 20));
$$;

-- 6. Row Level Security (RLS) note
-- Enable RLS on both tables so the public anon key cannot read or overwrite your KB.
-- In n8n, authenticate Supabase HTTP Request nodes with your Supabase service_role key
-- (or a dedicated restricted role with grants on kb_documents, kb_chunks, and match_kb_chunks).
alter table public.kb_documents enable row level security;
alter table public.kb_chunks enable row level security;

-- Optional: grant execute on RPC to service_role only
revoke all on function public.match_kb_chunks(vector, float, int) from public;
grant execute on function public.match_kb_chunks(vector, float, int) to service_role;
