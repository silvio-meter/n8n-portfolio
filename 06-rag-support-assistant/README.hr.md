# RAG baza znanja i trijaža korisničkih upita (n8n + Supabase pgvector)

Produkcijski orijentiran RAG (Retrieval-Augmented Generation) tijek rada u n8n koji indeksira dokumentaciju i help članke u Supabase `pgvector`, pronalazi najrelevantnije ulomke za svaki novi korisnički tiket, klasificira hitnost i kategoriju, u kodu provjerava citirane izvore i sprema nacrt odgovora u Gmail Drafts za ljudski pregled umjesto automatskog slanja klijentima.

Ovaj tijek rada rješava glavni problem AI podrške: uvjerljive halucinacije i izmišljene linkove. Vektorska pretraga, strukturirana JSON trijaža, stroga provjera URL-ova i deterministički rezervni plan nalaze se u jednom preglednom tijeku rada.

![status](https://img.shields.io/badge/n8n-2.x-orange) ![nodes](https://img.shields.io/badge/nodes-37-blue) ![vector-db](https://img.shields.io/badge/Supabase-pgvector-3ecf8e)

![Arhitektura tijeka rada: 06. RAG baza znanja i trijaža upita](../docs/screenshots/06-rag-support-assistant.png)

## Što tijek rada radi

Obje grane koriste jedan središnji čvor **Settings** (Supabase URL, model za embeddings, veličina i preklapanje ulomaka, `match_threshold`, `match_count`, `min_confidence`, URL Google Sheeta i email vlasnika za eskalacije) te imaju ručne okidače s probnim podacima za brzo testiranje.

### Grana A: Idempotentno indeksiranje baze znanja
1. **Prima Markdown članak** putem webhooka (`POST /rag-kb-ingest`) ili ručnog okidača (`doc_id`, `title`, `category`, `source_url`, `content_markdown`).
2. **Provjerava i dijeli tekst** u JavaScript kodu na ulomke s preklapanjem (zadano 900 znakova, 150 preklapanja) duž granica odlomaka i rečenica te računa deterministički hash sadržaja.
3. **Ažurira metapodatke** u tablici `kb_documents` i **briše stare ulomke** za isti `doc_id` u `kb_chunks`, tako da ponovno učitavanje ažuriranog članka nikad ne stvara duplikate.
4. **Generira vektore (embeddings)** putem OpenAI Embeddings API-ja (`text-embedding-3-small`, 1536 dimenzija) i sprema ih u Supabase `pgvector`.

### Grana B: Trijaža tiketa i RAG nacrt odgovora uz ljudsku kontrolu
1. **Validira tiket i filtrira spam** putem webhooka (`POST /rag-support-ticket`) ili ručnog okidača. Ispunjen `honeypot` ili očiti spam tiho se odbacuju s HTTP 200 bez trošenja API poziva.
2. **Vektorizira upit** (`subject + message`) i poziva Supabase RPC funkciju `match_kb_chunks` s podesivim pragom `match_threshold` (zadano `0.72`) i brojem rezultata `match_count` (zadano `5`).
3. **Slaže kontekst otporan na prompt injection**, pri čemu se korisnički tekst prosljeđuje isključivo kao nepouzdani JSON podatak uz numerirane izvatke iz baze znanja.
4. **Pokreće LLM trijažu i nacrt** (xAI Grok + Structured Output Parser) koji vraća strogi JSON: `category`, `urgency`, `confidence`, `needs_escalation`, `cited_sources[]`, `summary` i `draft_reply`.
5. **Provodi determinističke sigurnosne provjere u kodu** (`Validate RAG Output`):
   - Uklanja iz `cited_sources` svaki URL koji nije stvarno vraćen iz Supabase `match_kb_chunks` (nula izmišljenih linkova).
   - Ako pretraga vrati 0 ulomaka, LLM zakaže, nema potvrđenih izvora ili je `confidence < min_confidence` (zadano `0.65`), prisilno postavlja `needs_escalation = true` i zamjenjuje odgovor sigurnim rezervnim nacrtom bez nagađanja.
6. **Upisuje ili ažurira tiket** u Google Sheets (tab `Tickets`, upsert po `ticket_id`).
7. **Kreira Gmail nacrt (Draft)** za klijenta s provjerenim linkovima dokumentacije. **Nikad ne šalje odgovor klijentu automatski.**
8. **Šalje eskalacijsku obavijest vlasniku** (`owner@example.com`) kada je `urgency = high` ili `needs_escalation = true`.

## Uključene datoteke

- `workflow.json`: n8n 2.x tijek rada spreman za uvoz (37 čvorova uključujući 3 bilješke, bez pravih ključeva).
- `supabase-schema.sql`: SQL skripta za `pgvector`, tablice `kb_documents` i `kb_chunks` s HNSW indeksom, RPC funkciju `match_kb_chunks` i RLS postavke.
- `test-data/kb-articles.json`: 4 realistična SaaS help članka (naplata i računi, DNS/SSL za vlastitu domenu, SAML SSO i 2FA, API limiti i webhook potpisi).
- `test-data/sheet-template-tickets.csv`: predložak Google Sheets kartice `Tickets` s 2 probna retka.
- `test-data/test-payloads/`: 4 `curl` skripte za testiranje (normalan tiket iz baze, hitna eskalacija, pitanje izvan baze za rezervni nacrt i spam honeypot).

## Postavljanje i testiranje

1. **Supabase**: U Supabase SQL Editoru pokreni `supabase-schema.sql`.
2. **Google Sheets**: Napravi tablicu s karticom `Tickets` i uvezi `test-data/sheet-template-tickets.csv`.
3. **Uvezi `workflow.json`** u n8n 2.x i poveži vjerodajnice (`Supabase Service Key`, `OpenAI Embeddings API`, `xAI account`, `Google Sheets account`, `Gmail account`).
4. **Uredi čvor `Settings`**: upiši svoj `supabase_url`, `sheet_url` i `owner_email`.
5. **Učitaj probnu bazu znanja**: pošalji članke iz `test-data/kb-articles.json` na `/webhook-test/rag-kb-ingest` (ili pokreni `Manual: Test KB Ingest`).
6. **Pokreni 4 testne skripte** iz mape `test-data/test-payloads/` i provjeri rezultate u Google Sheetu i Gmail Drafts mapi.

## Sigurnost i trošak

- Indeksiranje 4 članka i 100 tiketa s `text-embedding-3-small` košta manje od 0,01 USD.
- Svaki valjani tiket troši 1 embedding poziv i 1 LLM poziv (honeypot i spam ne troše ništa).
- Čovjek je uvijek u petlji: odgovori klijentima spremaju se isključivo kao Gmail nacrti za pregled prije slanja.
