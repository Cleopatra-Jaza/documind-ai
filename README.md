# DocuMind AI (CiteBase)

> **🚀 Live Demo:** [https://documind-ai-flax-ten.vercel.app](https://documind-ai-flax-ten.vercel.app)
>
> Click **"1-Click Try Live Demo"** on the login page to instantly try the recruiter demo — no signup required. Zero-friction onboarding for recruiters and hiring managers.

Production-ready RAG SaaS dashboard for HR & product policy Q&A, built with Next.js 16, Tailwind CSS, Supabase pgvector, Google Gemini API, and Vercel AI SDK.

## Overview

DocuMind AI lets recruiters, HR teams, and product managers upload PDFs, DOCX, TXT, CSV, JSON files, and website URLs, then ask natural-language questions against their indexed documents. Every answer is grounded strictly in uploaded content with page-level citations that jump directly to the highlighted passage in an embedded document viewer.

## Key Features

| Feature | Description |
|---|---|
| **Multi-format Knowledge Ingestion** | Upload PDF, DOCX, TXT, MD, CSV, JSON files or paste website URLs. Gemini extracts text page-by-page and chunks it for vector search. |
| **Multi-tenant Workspaces** | Row-level security (RLS) per user; each user sees only their own documents. Max 3 workspaces per user. |
| **Usage Quotas** | Enforced backend quotas: max 3 workspaces per user, max 25 messages/day, with real-time progress bars in the sidebar. |
| **Vector Similarity Search** | `gemini-embedding-001` 768-dimensional vectors stored in Supabase `pgvector`. Cosine similarity search via `match_document_chunks` RPC, filtered strictly by `workspace_id`. |
| **Grounded RAG Chat** | `gemini-3.5-flash-lite` answers **only** from retrieved context. Clickable page-level citations (`Source: Policy.pdf (Page 4)`) jump to and highlight the matching snippet in the right-panel Document Viewer. |
| **1-Click AI Document Summary** | `POST /api/summarize` generates an Executive Summary + Key Takeaways for the active document (Gemini) and displays them in a frosted-glass modal over the viewer. |
| **Voice-to-Text Input & Markdown Export** | Browser SpeechRecognition mic input fills the chat composer, and a 1-click Export downloads the current workspace chat + `Source: file (Page X)` citations as a clean `.md` report. |
| **In-Document Search & Document Management** | Live keyword filtering/highlighting inside the 3D-tilted white paper viewer, document switcher dropdown, and document deletion (`DELETE /api/documents`) with chunk cleanup. |
| **3D Glassmorphic SaaS UI** | Framer Motion spring animations, frosted-glass panels, animated ambient aurora background, interactive 3D document tilt, and a light/dark theme toggle. |
| **Anti-hallucination Guardrails** | Strict system prompt forces the model to answer **only** from retrieved context; otherwise it must respond verbatim: *"I couldn't find the answer to that in your uploaded documents."* |

## System Architecture

```mermaid
graph TD
    subgraph Frontend[Next.js 16 Frontend]
        UI[3-Column Glass UI<br/>Sidebar • ChatPanel • DocumentViewer]
        Login[Login Page<br/>Email/Password + 1-Click Demo]
    end

    subgraph Ingest[Ingestion API — /api/ingest]
        PDF[PDF Upload<br/>multipart/form-data]
        URL[Website URL<br/>JSON body]
        PP[Gemini PDF Extraction<br/>gemini-3.5-flash-lite + inlineData]
        DOCX[DOCX via Mammoth]
        TXT[TXT/MD/CSV/JSON<br/>buffer.toString]
        Chunk[Chunking<br/>800 chars / 150 overlap]
        Emb[Gemini gemini-embedding-001<br/>768-dim vectors]
    end

    subgraph Storage[Supabase — pgvector]
        Tables[Tables<br/>workspaces • documents<br/>document_chunks • messages]
        RLS[Row-Level Security<br/>workspace isolation]
    end

    subgraph RAG[RAG Chat API — /api/chat]
        Auth[Auth session validation<br/>+ usage limit check]
        QEmb[Query embedding<br/>gemini-embedding-001]
        Match[match_document_chunks RPC<br/>p_workspace_id filter / threshold 0.3]
        LLM[gemini-3.5-flash-lite<br/>generateText]
        Meta[Citations + suggested questions]
    end

    subgraph Summary[Summary API — /api/summarize]
        Sum[Fetch workspace document chunks<br/>+ generateText summary JSON]
    end

    UI --> Login
    UI -->|upload PDF / URL / TXT / DOCX| Ingest
    PDF --> PP
    URL --> PP
    PP --> Chunk
    DOCX --> Chunk
    TXT --> Chunk
    Chunk --> Emb
    Emb -->|store chunks| Tables
    UI -->|ask question| RAG
    RAG --> Auth
    RAG --> QEmb
    QEmb --> Match
    Match -->|top-5 chunks| Tables
    Tables --> LLM
    LLM -->|answer + citations + meta| UI
    UI -->|summarize document| Summary
    Summary --> Tables
    Summary -->|summary + key points| UI
    UI -->|click citation| DocumentViewer
    DocumentViewer -->|document switcher / search / delete| Tables
```

## Local Setup

### Prerequisites

- Node.js 18+
- pnpm / npm / yarn
- A Supabase project with the `pgvector` extension enabled
- A Google Gemini API key

### 1. Clone & install

```bash
cd documind-ai
npm install
```

### 2. Environment variables

Create `.env.local` in the project root:

```env
# Supabase (SSR / Browser / Service Role)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Google Gemini
GEMINI_API_KEY=your-gemini-api-key
```

### 3. Supabase schema

Run the following SQL in your Supabase SQL editor to create tables, enable RLS, and register the `match_document_chunks` RPC:

```sql
-- Enable pgvector extension
create extension if not exists vector;

-- Profiles (extends auth.users)
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  created_at timestamptz default now()
);

-- Workspaces
create table if not exists workspaces (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  created_at timestamptz default now()
);

-- Documents
create table if not exists documents (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references workspaces(id) on delete cascade not null,
  file_name text not null,
  file_type text not null,
  page_count int default 0,
  status text default 'processing', -- processing | ready | error
  storage_path text,
  storage_url text,
  created_at timestamptz default now()
);

-- Document chunks with pgvector embeddings
create table if not exists document_chunks (
  id uuid default gen_random_uuid() primary key,
  document_id uuid references documents(id) on delete cascade not null,
  workspace_id uuid references workspaces(id) on delete cascade not null,
  page_number int not null,
  content text not null,
  embedding vector(768),
  created_at timestamptz default now()
);

-- Messages (chat history; linked to workspace)
create table if not exists messages (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references workspaces(id) on delete cascade not null,
  role text not null, -- user | assistant
  content text not null,
  created_at timestamptz default now()
);

-- RLS policies
alter table profiles enable row level security;
alter table workspaces enable row level security;
alter table documents enable row level security;
alter table document_chunks enable row level security;
alter table messages enable row level security;

create policy "users own profiles" on profiles
  for all using (auth.uid() = id);

create policy "users own workspaces" on workspaces
  for all using (auth.uid() = user_id);

create policy "users see workspace documents" on documents
  for all using (
    exists (select 1 from workspaces w where w.id = documents.workspace_id and w.user_id = auth.uid())
  );

create policy "users see workspace chunks" on document_chunks
  for all using (
    exists (select 1 from workspaces w where w.id = document_chunks.workspace_id and w.user_id = auth.uid())
  );

create policy "users see workspace messages" on messages
  for all using (
    exists (select 1 from workspaces w where w.id = messages.workspace_id and w.user_id = auth.uid())
  );

-- Vector search RPC (filtered strictly by workspace)
create or replace function match_document_chunks(
  p_workspace_id uuid,
  p_query_embedding vector(768),
  p_match_threshold float,
  p_match_count int
)
returns table (
  document_id uuid,
  file_name text,
  page_number int,
  content text,
  similarity float
)
language plpgsql
as $$
begin
  return query
  select d.id as document_id, d.file_name, dc.page_number, dc.content,
         1 - (dc.embedding <=> p_query_embedding) as similarity
  from document_chunks dc
  join documents d on d.id = dc.document_id
  where d.workspace_id = p_workspace_id
    and 1 - (dc.embedding <=> p_query_embedding) > p_match_threshold
  order by similarity desc
  limit p_match_count;
end;
$$;
```

### 4. Run locally

```bash
npm run dev
```

Open `http://localhost:3000` — you'll be redirected to `/login`. Use **1-Click Try Live Demo** to instantiate the recruiter demo user and seed workspaces immediately.

## Environment Variables (Vercel)

| Variable | Required | Description | Example |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL | `https://abc123.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon (public) key | `eyJhbG...` |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key (server-only) | `eyJhbG...` |
| `GEMINI_API_KEY` | Yes | Google Gemini API key for embeddings + chat | `AIza...` |

Add all four in **Vercel Project Settings → Environment Variables**, then redeploy.

## Project Structure

```
src/
├── app/
│   ├── page.tsx                 # Main 3-column dashboard
│   ├── login/page.tsx           # Login + 1-Click Demo CTA
│   ├── api/
│   │   ├── chat/route.ts        # RAG chat (gemini-3.5-flash-lite + generateText)
│   │   ├── demo/route.ts        # Demo user + workspace seeding
│   │   ├── documents/route.ts   # List/delete workspace documents + chunks
│   │   ├── ingest/route.ts      # PDF/DOCX/TXT/URL ingestion pipeline
│   │   ├── summarize/route.ts   # 1-click AI document summary
│   │   ├── usage/route.ts       # Workspace/message limit checks
│   │   └── workspaces/route.ts  # Workspace creation (max 3 per user)
│   └── layout.tsx
├── components/
│   ├── Sidebar.tsx              # Left panel: workspaces, uploads, usage, docs
│   ├── ChatPanel.tsx            # Center panel: streaming RAG chat, voice, export
│   └── DocumentViewer.tsx       # Right panel: 3D paper viewer, search, summary
├── lib/
│   ├── gemini.ts                # Google Gemini client (createGoogleGenerativeAI)
│   └── supabase/
│       ├── client.ts            # Browser Supabase client
│       ├── server.ts            # SSR Supabase client
│       └── admin.ts             # Service-role Supabase client
└── middleware.ts                # Auth route protection
```

## Verification

```bash
npm run build      # production build + typecheck
npm run lint       # ESLint
npx tsc --noEmit   # TypeScript check
```

All checks pass cleanly on the current tree.
