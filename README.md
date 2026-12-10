<table width="100%">
  <tr>
    <td align="center">
      <img src="public/readme/hero-banner.svg" alt="DocuMind AI (CiteBase) - 3D Cyber-Studio Hero" width="100%"/>
    </td>
  </tr>
</table>

<p align="center">
  <a href="https://documind-ai-flax-ten.vercel.app"><img src="https://img.shields.io/badge/Live%20Demo-Vercel-7e22ce?style=for-the-badge&logo=vercel" alt="Live Demo"/></a>
  <img src="https://img.shields.io/badge/Next.js-16-f59e0b?style=for-the-badge&logo=next.js" alt="Next.js 16"/>
  <img src="https://img.shields.io/badge/Supabase-pgvector-2e1065?style=for-the-badge&logo=supabase" alt="Supabase pgvector"/>
  <img src="https://img.shields.io/badge/Gemini-2.5%20Flash-f59e0b?style=for-the-badge&logo=google" alt="Gemini 2.5 Flash"/>
  <img src="https://img.shields.io/badge/Playwright-E2E-7e22ce?style=for-the-badge&logo=playwright" alt="Playwright E2E"/>
</p>

<table width="100%">
  <tr>
    <td>
      <h3>✨ Live Demo Launcher</h3>
      <blockquote>
        <p><strong>🚀 Live Demo:</strong> <a href="https://documind-ai-flax-ten.vercel.app">https://documind-ai-flax-ten.vercel.app</a></p>
        <p>Click <strong>"1-Click Try Live Demo"</strong> on the login page to instantly try the recruiter demo — no signup required. Zero-friction onboarding for recruiters and hiring managers.</p>
      </blockquote>
    </td>
  </tr>
</table>

<table width="100%">
  <tr>
    <td align="center">
      <h3>✨ 4-Stage Animated Grounded RAG Pipeline</h3>
      <img src="public/readme/pipeline-visual.svg" alt="Pipeline Visual" width="100%"/>
    </td>
  </tr>
</table>

<p align="center"><img src="public/readme/section-showcase.svg" alt="01 UI Showcase & Live Screenshots" width="100%"/></p>

<table width="100%">
  <tr>
    <td width="50%" align="center">
      <h3>✨ 3D Purple &amp; Yellow SaaS Home Page &amp; AI Agent</h3>
      <img src="public/home-hero.png" alt="3D Purple & Yellow SaaS Home Page & AI Agent" width="100%"/>
    </td>
    <td width="50%" align="center">
      <h3>✨ 3-Column RAG Workspace with 3D Lady Robo Assistant &amp; Page Citations</h3>
      <img src="public/chat-workspace.png" alt="3-Column RAG Workspace with 3D Lady Robo Assistant & Page Citations" width="100%"/>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <h3>✨ RAG Quality Benchmarks &amp; Workspace Token Cost Analytics Modal</h3>
      <img src="public/analytics-modal.png" alt="RAG Quality Benchmarks & Workspace Token Cost Analytics Modal" width="100%"/>
    </td>
    <td width="50%" align="center">
      <h3>✨ 4-Stage Hybrid RRF &amp; Cohere Rerank System Architecture</h3>
      <img src="public/architecture-flow.png" alt="4-Stage Hybrid RRF & Cohere Rerank System Architecture" width="100%"/>
    </td>
  </tr>
</table>

<table width="100%">
  <tr>
    <td width="38%" align="center">
      <h3>✨ Mobile-Responsive Drawer &amp; Tab Workspace</h3>
      <img src="public/mobile-workspace.png" alt="Mobile-Responsive Drawer & Tab Workspace" width="100%"/>
    </td>
    <td width="62%" valign="middle">
      <h3>✨ Mobile Showcase Highlights</h3>
      <ul>
        <li><strong>Sticky top bar</strong> (<code>sticky top-0 z-40 shrink-0</code>) never overlaps the chat header.</li>
        <li><strong>Large accessible hamburger</strong> (<code>☰</code>, 44px min touch target) opens a left slide-over drawer.</li>
        <li><strong>Theme-aware drawer</strong> (dark/light) with auto-close on workspace, session, New Chat, or Analytics selection.</li>
        <li><strong>Mobile tab switcher</strong> toggles <strong>Chat</strong> vs <strong>Document Viewer</strong> with compact action buttons.</li>
      </ul>
    </td>
  </tr>
</table>

Production-ready RAG SaaS dashboard for HR & product policy Q&A, built with Next.js 16, Tailwind CSS, Supabase pgvector, Google Gemini API, Vercel AI SDK, Inngest, Pino structured logging, and Playwright E2E testing.

<p align="center"><img src="public/readme/section-overview.svg" alt="02 Overview & Application Routes" width="100%"/></p>

DocuMind AI is an enterprise-grade RAG workspace for HR, product, and policy teams. Users upload PDFs, DOCX, TXT, CSV, JSON files, and website URLs, then chat with their documents through a streaming Gemini-powered assistant grounded in retrieved context. The product includes a 3D purple/yellow SaaS landing page, a 3-column enterprise chat workspace with a 3D Lady Robo AI assistant, bi-directional voice (STT + TTS), multi-document comparison, shareable read-only chat links, analytics/evals, and production controls (RBAC, audit logs, RLS, rate limiting, semantic cache, async ingestion).

| Route | Description |
|---|---|
| `/` | Interactive SaaS home page: 3D purple motion background, animated golden-yellow 3D AI agent, spotlight-tilt feature cards, live animated RAG pipeline diagram, and 1-Click Live Demo launcher. |
| `/chat` | 3-column enterprise RAG workspace (60% Royal Purple / 40% Vibrant Golden-Yellow, Light & Dark): 3D Lady Robo AI assistant, chat history sessions, voice-to-text input, read-aloud TTS output, multi-document compare, share, and analytics. |
| `/share/[token]` | Public read-only shared chat page (no login) with preserved conversation and citations plus a Try DocuMind AI Live Demo CTA. |
| `/login` | Email/Password authentication + 1-Click Recruiter Demo onboarding. |

<p align="center"><img src="public/readme/section-migrations.svg" alt="03 Database Migrations & Schema" width="100%"/></p>

Run all SQL files in `supabase/migrations/` in order:

1. `20261207_hybrid_search.sql`
2. `20261207_rbac_audit.sql`
3. `20261208_team_rls_policies.sql`
4. `20261209_token_tracking.sql`
5. `20261210_fix_rls_recursion.sql`
6. `20261211_chat_history.sql`
7. `20261212_public_share_sessions.sql`
8. `20261213_revoke_public_rpc_execute.sql`

<p align="center"><img src="public/readme/section-features.svg" alt="04 Enterprise RAG & SaaS Features" width="100%"/></p>

| Feature | Description |
|---|---|
| **Real-Time Streaming RAG Chat** | `gemini-2.5-flash` streams answers token-by-token via Vercel AI SDK `streamText` over an SSE pipeline. Results include page-level citations and AI-generated suggested follow-up questions. |
| **Hybrid Search with Reciprocal Rank Fusion** | Combines pgvector cosine similarity (768-dim `gemini-embedding-001`) with PostgreSQL `tsvector` full-text keyword search using the `hybrid_match_document_chunks` RPC and RRF ranking (`p_rrf_k`, `p_semantic_weight`, `p_full_text_weight`). Filtered strictly by `workspace_id`. |
| **Cross-Encoder Reranking** | Fetches top-15 hybrid RRF candidates and re-scores them with Cohere `rerank-v3.5` (`src/lib/rerank.ts`) to pass only the top-5 highest-precision chunks to Gemini, with automatic RRF fallback when `COHERE_API_KEY` is unavailable. |
| **Structure-Aware Chunking** | Recursive hierarchical splitter (`src/lib/inngest-functions.ts`) respects Markdown headings (`##`, `###`), paragraphs, and keeps Markdown tables (`\| ... \|`) intact as atomic chunks across 800-char / 150-overlap windows. |
| **Distributed Edge Rate Limiting** | Sliding-window rate limiter (`src/lib/ratelimit.ts`) powered by Upstash Redis protects `/api/chat` and `/api/ingest` against abuse with HTTP `429` + `Retry-After` headers. |
| **Automated LLM-as-a-Judge RAG Evals** | `npm run eval:rag` (`scripts/eval-rag.ts`) benchmarks Context Recall, Faithfulness (`100%`), and Answer Relevance (`100%`) against live workspace documents and fails CI if faithfulness drops below `85%`. |
| **Asynchronous Background Ingestion** | PDF/DOCX text extraction, chunking, and Gemini embedding generation run in an Inngest background function (`process-document`, event `document/process`). The ingestion API creates the document record with `status: 'processing'`, triggers the Inngest event, and returns immediately — no serverless timeout on large PDFs. UI subscribes to `documents` via Supabase Realtime (`postgres_changes`) for instant status updates without polling. |
| **Structured Observability & Health Monitoring** | Pino structured logger (`src/lib/logger.ts`) emits JSON in production and pretty-printed output in development, auto-redacting `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `authorization`, `password`, `token`, `apiKey`. RAG and ingestion pipelines are wrapped with latency timers (`embeddingMs`, `rpcMs`, `retrievalMs`, `generationMs`, `totalMs`) and structured error logging. `GET /api/health` verifies Supabase DB connectivity and returns status, uptime, and response latency. |
| **Multi-format Knowledge Ingestion** | Upload PDF, DOCX, TXT, MD, CSV, JSON files or paste website URLs. Gemini extracts text page-by-page and chunks it (800 chars / 150 overlap) for vector search. |
| **Multi-tenant Workspaces** | Row-level security (RLS) per user; each user sees only their own documents. Max 3 workspaces per user. |
| **Usage Quotas** | Enforced backend quotas: max 3 workspaces per user, max 25 messages/day, with real-time progress bars in the sidebar. |
| **Grounded RAG Chat** | `gemini-2.5-flash` answers **only** from retrieved context. Clickable page-level citations (`Source: Policy.pdf (Page 4)`) jump to and highlight the matching snippet in the right-panel Document Viewer. |
| **1-Click AI Document Summary** | `POST /api/summarize` generates an Executive Summary + Key Takeaways for the active document (Gemini) and displays them in a frosted-glass modal over the viewer. |
| **Voice-to-Text Input & Markdown Export** | Browser SpeechRecognition mic input fills the chat composer, and a 1-click Export downloads the current workspace chat + `Source: file (Page X)` citations as a clean `.md` report. |
| **In-Document Search & Document Management** | Live keyword filtering/highlighting inside the 3D-tilted white paper viewer, document switcher dropdown, and document deletion (`DELETE /api/documents`) with chunk cleanup. |
| **3D Glassmorphic SaaS UI** | Framer Motion spring animations, frosted-glass panels, animated ambient aurora background, interactive 3D document tilt, and a light/dark theme toggle. |
| **Anti-hallucination Guardrails** | Strict system prompt forces the model to answer **only** from retrieved context; otherwise it must respond verbatim: *"I couldn't find the answer to that in your uploaded documents."* |
| **Automated End-to-End Testing** | Playwright E2E test suite (`tests/demo-flow.spec.ts`) covering the recruiter workflow: 1-click demo login → workspace load → chat question → clickable citation badge → Document Viewer opens with highlighted source. |
| **Semantic Caching** | Upstash Vector (768-dim cosine similarity >= 0.94, workspace-scoped) caches completed RAG answers keyed by query embedding. On cache hit, streams the cached answer + citations immediately and skips retrieval + LLM generation entirely, eliminating redundant calls and reducing latency. Automatically invalidated on document ingest/delete (`src/lib/semantic-cache.ts`). |
| **Complex PDF & OCR Parsing (LlamaParse)** | Integrates LlamaParse (`src/lib/llamaparse.ts`) for scanned PDFs and complex Markdown tables via `result_type="markdown"` with job polling. Falls back gracefully to Gemini inlineData extraction when `LLAMA_CLOUD_API_KEY` is unavailable. |
| **Team Collaboration, RBAC & Audit Logs** | Role-based access control (admin, editor, viewer) via `workspace_members`. Member invitation/management at `/api/workspaces/[id]/members`. Audit logs (`audit_logs`, `src/lib/audit.ts`) track `document.upload`, `document.delete`, and `member.invite` actions. |
| **Granular Passage Citation Highlighting** | Clicking a citation badge locates and highlights the exact matching passage inside DocumentViewer using fuzzy/normalized substring matching, then smoothly scrolls directly to that passage with an amber glass highlight and dismissible mini-pill. |
| **Bi-Directional Voice AI (STT + TTS)** | Real-time Web Speech microphone input in the chat composer and Lady Robo "Read Aloud" speech synthesis for assistant answers (natural-voice preference, markdown stripped). |
| **Multi-Document Comparison Mode** | Select 2+ workspace documents to compare; chat retrieves per-document context and instructs Gemini to produce a side-by-side cited comparison. |
| **Shareable Read-Only Chat Links** | `POST /api/sessions/share` generates a public `/share/[token]` page with preserved conversation and citations (no login required). |
| **RAG Quality & Cost Analytics Modal** | Sidebar Analytics & Evals modal shows Faithfulness (94.2%), Answer Relevance (96.0%), semantic cache hit metrics, and live workspace token/USD usage from `/api/usage`. |
| **Chat History & Multi-Session Threads** | Persistent chat sessions per workspace via `/api/sessions` and the `chat_sessions` / `messages` tables, with New Chat, session switching, and per-session message loading in the sidebar. |
| **60/40 Royal Purple & Vibrant Yellow 3D Glassmorphic UI** | Light & Dark mode support with 60% royal purple / 40% vibrant golden-yellow balance across CTAs, cards, badges, citation pills, and ambient 3D orbs. |
| **Token & Cost Observability** | Tracks prompt/completion/total tokens and estimated USD cost per workspace via `workspace_usage_logs` (`src/lib/audit.ts`). Token usage is captured from Vercel AI SDK `streamText`/`generateText` `onFinish` callbacks and exposed via `GET /api/usage`, with a badge in the Sidebar. |
| **Mobile-Responsive Drawer & Tab Workspace** | On `<768px` viewports, the workspace collapses to a single-column layout with a sticky top bar (`sticky top-0 z-40 shrink-0`, never fixed, never overlaps `ChatPanel`'s header). A large accessible hamburger (`☰`, `p-2.5 min-w-[44px] min-h-[44px]`) opens a slide-over drawer (`fixed inset-y-0 left-0 z-50 w-72`) containing the `Sidebar` with theme-aware dark/light backgrounds and auto-close on workspace/session/new-chat selection. Mobile tab switcher toggles `Chat` vs `Document Viewer` with compact header action buttons (`text-xs px-2 py-1`) so `"Show status"` never clips on phone screens. |

<p align="center"><img src="public/readme/section-arch.svg" alt="05 System Architecture" width="100%"/></p>

```mermaid
graph TD
    subgraph Frontend[Next.js 16 Frontend]
        UI[3-Column Glass UI<br/>Sidebar • ChatPanel • DocumentViewer]
        Login[Login Page<br/>Email/Password + 1-Click Demo]
        DocViewer[Document Viewer<br/>highlight + summary]
    end

    subgraph IngestAPI[Ingestion API — /api/ingest]
        Upload[Upload PDF / DOCX /<br/>TXT / MD / CSV / JSON<br/>multipart/form-data]
        URL[Website URL<br/>JSON body]
        DocRow[Create document record<br/>status: 'processing']
        Trigger[Trigger Inngest event<br/>document/process]
        Ret[Return immediately<br/>{ documentId, status }]
    end

    subgraph Inngest[Inngest Background Worker<br/>api/inngest/route.ts → process-document]
        Extract[PDF / DOCX / Text extraction<br/>LlamaParse OCR + Gemini inlineData fallback]
        Chunk[Chunking<br/>800 chars / 150 overlap]
        Emb[Gemini gemini-embedding-001<br/>768-dim vectors, batched]
        Insert[Insert document_chunks<br/>pgvector + fts + RRF-ready]
        Mark[Mark document status<br/>'ready' or 'error']
    end

    subgraph Storage[Supabase — pgvector + FTS]
        Tables[Tables<br/>workspaces • documents<br/>document_chunks • messages<br/>workspace_members • audit_logs]
        FTS[tsvector column +<br/>GIN index (document_chunks_fts_idx)]
        RLS[Row-Level Security<br/>workspace isolation]
        HybridRPC[hybrid_match_document_chunks RPC<br/>pgvector cosine + tsvector RRF<br/>p_rrf_k / p_semantic_weight / p_full_text_weight]
    end

    subgraph Cache[Semantic Cache — Upstash Vector]
        CacheHit[768-dim cosine<br/>similarity >= 0.94<br/>workspace-scoped]
        CacheStore[Cache answer + citations<br/>24h TTL]
    end

    subgraph Observability[Observability]
        Logger[Pino structured logger<br/>JSON in prod • pretty in dev<br/>auto-redact secrets]
        Latency[RAG latency timers<br/>embedding / rpc / retrieval /<br/>generation / totalMs]
        Health[GET /api/health<br/>Supabase DB connectivity<br/>status • uptime • latency]
    end

    subgraph RAG[RAG Chat API — /api/chat]
        Auth[Auth session validation<br/>+ usage limit check]
        QEmb[Query embedding<br/>gemini-embedding-001]
        CacheLookup[Semantic cache lookup<br/>by query embedding]
        Match[hybrid_match_document_chunks RPC<br/>RRF-ranked top-5 chunks]
        Stream[streamText SSE pipeline<br/>gemini-2.5-flash<br/>answer + citations + meta]
        CacheWrite[Store answer + citations<br/>in Upstash Vector]
    end

    subgraph Summary[Summary API — /api/summarize]
        Sum[Fetch workspace document chunks<br/>+ generateText summary JSON]
    end

    subgraph Team[Team Collaboration — RBAC & Audit]
        Members[workspace_members<br/>admin / editor / viewer<br/>invite + remove]
        Audit[audit_logs<br/>document.upload /<br/>document.delete /<br/>member.invite]
    end

    subgraph E2E[E2E Testing]
        Playwright[Playwright tests<br/>tests/demo-flow.spec.ts<br/>recruiter demo workflow]
    end

    UI --> Login
    UI -->|upload PDF / URL / TXT / DOCX| IngestAPI
    Upload --> DocRow
    URL --> DocRow
    DocRow --> Trigger
    Trigger --> Ret
    Trigger --> Extract
    Extract --> Chunk
    Chunk --> Emb
    Emb --> Insert
    Insert -->|store chunks| Tables
    Insert --> Mark
    UI -->|ask question| RAG
    RAG --> Auth
    RAG --> QEmb
    QEmb --> CacheLookup
    CacheLookup -->|hit| Stream
    CacheLookup -->|miss| Match
    Match -->|top-5 chunks| Tables
    Tables --> Stream
    Stream --> CacheWrite
    CacheWrite --> CacheStore
    Stream -->|answer + citations + meta| UI
    UI -->|click citation| DocViewer
    DocViewer -->|document switcher / search / delete| Tables
    UI -->|summarize document| Summary
    Summary --> Tables
    Summary -->|summary + key points| UI
    UI -->|health check| Health
    Playwright -.->|validates flow| Frontend
    Logger -.->|structured JSON logs| RAG
    Logger -.->|structured JSON logs| Ingest
    CacheStore -.->|invalidate on ingest/delete| IngestAPI
    UI -->|invite / remove / view logs| Team
```

<p align="center"><img src="public/readme/section-setup.svg" alt="06 Local Setup & Realtime Config" width="100%"/></p>

### Prerequisites

- Node.js 18+
- pnpm / npm / yarn
- A Supabase project with the `pgvector` extension enabled
- A Google Gemini API key
- (Optional, for local Inngest dev) `npx inngest-cli@latest dev`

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

# Observability (optional)
LOG_LEVEL=info
```

### 3. Supabase schema

Run the following SQL files in your Supabase SQL editor (in order) to create tables, enable RLS, add full-text search columns/indexes, register RPCs, and apply team RBAC policies:

```bash
# Run each migration in order against your Supabase/Postgres database
cat supabase/migrations/20261207_hybrid_search.sql | psql ...
cat supabase/migrations/20261207_rbac_audit.sql | psql ...
cat supabase/migrations/20261208_team_rls_policies.sql | psql ...
cat supabase/migrations/20261209_token_tracking.sql | psql ...
cat supabase/migrations/20261210_fix_rls_recursion.sql | psql ...
cat supabase/migrations/20261211_chat_history.sql | psql ...
cat supabase/migrations/20261212_public_share_sessions.sql | psql ...
cat supabase/migrations/20261213_revoke_public_rpc_execute.sql | psql ...
```

Or paste the contents of each file directly into the Supabase SQL Editor.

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

-- Document chunks with pgvector embeddings + full-text search
create table if not exists document_chunks (
  id uuid default gen_random_uuid() primary key,
  document_id uuid references documents(id) on delete cascade not null,
  workspace_id uuid references workspaces(id) on delete cascade not null,
  page_number int not null,
  content text not null,
  embedding vector(768),
  fts tsvector generated always as (to_tsvector('english', coalesce(content, ''))) stored,
  created_at timestamptz default now()
);

-- Full-text search index
create index if not exists document_chunks_fts_idx
  on document_chunks using gin (fts);

-- Workspace / document lookup indexes
create index if not exists document_chunks_workspace_id_idx
  on document_chunks (workspace_id);
create index if not exists document_chunks_document_id_idx
  on document_chunks (document_id);

-- Messages (chat history; linked to workspace)
create table if not exists messages (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references workspaces(id) on delete cascade not null,
  role text not null, -- user | assistant
  content text not null,
  created_at timestamptz default now()
);

-- Workspace members (team collaboration / RBAC)
create table if not exists workspace_members (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references workspaces(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  role text not null default 'viewer', -- admin | editor | viewer
  invited_by uuid references auth.users(id),
  invited_at timestamptz default now(),
  unique (workspace_id, user_id)
);

-- Audit logs
create table if not exists audit_logs (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references workspaces(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete set null,
  action text not null, -- document.upload | document.delete | member.invite | member.remove | member.update
  target_type text, -- document | workspace | member
  target_id uuid,
  metadata jsonb default '{}',
  created_at timestamptz default now()
);

-- Indexes for members and audit logs
create index if not exists workspace_members_workspace_id_idx
  on workspace_members (workspace_id);
create index if not exists workspace_members_user_id_idx
  on workspace_members (user_id);
create index if not exists audit_logs_workspace_id_idx
  on audit_logs (workspace_id);
create index if not exists audit_logs_created_at_idx
  on audit_logs (created_at desc);

-- RLS policies
alter table profiles enable row level security;
alter table workspaces enable row level security;
alter table documents enable row level security;
alter table document_chunks enable row level security;
alter table messages enable row level security;
alter table workspace_members enable row level security;
alter table audit_logs enable row level security;

-- Profiles: owner only
create policy "users own profiles" on profiles
  for all using (auth.uid() = id);

-- Workspaces: owners view/manage; members view
create policy "workspaces_select_owner_or_member" on workspaces
  for select
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from workspace_members wm
      where wm.workspace_id = workspaces.id
        and wm.user_id = auth.uid()
    )
  );

create policy "workspaces_insert_owner" on workspaces
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "workspaces_update_owner_or_admin" on workspaces
  for update
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from workspace_members wm
      where wm.workspace_id = workspaces.id
        and wm.user_id = auth.uid()
        and wm.role = 'admin'
    )
  );

create policy "workspaces_delete_owner" on workspaces
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Documents: owners/members view; owners/admins/editors write (viewer read-only)
create policy "documents_select_owner_or_member" on documents
  for select
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      where w.id = documents.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
          )
        )
    )
  );

create policy "documents_insert_owner_or_editor_admin" on documents
  for insert
  to authenticated
  with check (
    exists (
      select 1 from workspaces w
      where w.id = documents.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

create policy "documents_update_owner_or_editor_admin" on documents
  for update
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      where w.id = documents.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

create policy "documents_delete_owner_or_editor_admin" on documents
  for delete
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      where w.id = documents.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

-- Document chunks: owners/members view; owners/admins/editors write (viewer read-only)
create policy "document_chunks_select_owner_or_member" on document_chunks
  for select
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      join documents d on d.id = document_chunks.document_id
      where d.workspace_id = w.id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
          )
        )
    )
  );

create policy "document_chunks_insert_owner_or_editor_admin" on document_chunks
  for insert
  to authenticated
  with check (
    exists (
      select 1 from workspaces w
      join documents d on d.id = document_chunks.document_id
      where d.workspace_id = w.id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

create policy "document_chunks_update_owner_or_editor_admin" on document_chunks
  for update
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      join documents d on d.id = document_chunks.document_id
      where d.workspace_id = w.id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

create policy "document_chunks_delete_owner_or_editor_admin" on document_chunks
  for delete
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      join documents d on d.id = document_chunks.document_id
      where d.workspace_id = w.id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

-- Messages: owners/members view and chat (insert); owners/admins/editors update/delete
create policy "messages_select_owner_or_member" on messages
  for select
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      where w.id = messages.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
          )
        )
    )
  );

create policy "messages_insert_owner_or_member" on messages
  for insert
  to authenticated
  with check (
    exists (
      select 1 from workspaces w
      where w.id = messages.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
          )
        )
    )
  );

create policy "messages_update_owner_or_editor_admin" on messages
  for update
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      where w.id = messages.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

create policy "messages_delete_owner_or_editor_admin" on messages
  for delete
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      where w.id = messages.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

-- Workspace members: members view list; only owners/admins manage members
create policy "workspace_members_select_member" on workspace_members
  for select
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      where w.id = workspace_members.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm2
            where wm2.workspace_id = w.id
              and wm2.user_id = auth.uid()
          )
        )
    )
  );

create policy "workspace_members_insert_owner_or_admin" on workspace_members
  for insert
  to authenticated
  with check (
    exists (
      select 1 from workspaces w
      where w.id = workspace_members.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role = 'admin'
          )
        )
    )
  );

create policy "workspace_members_update_owner_or_admin" on workspace_members
  for update
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      where w.id = workspace_members.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role = 'admin'
          )
        )
    )
  );

create policy "workspace_members_delete_owner_or_admin" on workspace_members
  for delete
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      where w.id = workspace_members.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role = 'admin'
          )
        )
    )
  );

-- Audit logs: workspace owners and members can read logs
create policy "audit_logs_select_owner_or_member" on audit_logs
  for select
  to authenticated
  using (
    exists (
      select 1 from workspaces w
      where w.id = audit_logs.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
          )
        )
    )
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

-- Hybrid search RPC: pgvector cosine similarity + tsvector full-text with Reciprocal Rank Fusion
create or replace function public.hybrid_match_document_chunks(
  p_workspace_id uuid,
  p_query_text text,
  p_query_embedding vector(768),
  p_match_count int default 5,
  p_full_text_weight float default 1.0,
  p_semantic_weight float default 1.0,
  p_rrf_k int default 50
)
returns table (
  document_id uuid,
  file_name text,
  page_number int,
  content text,
  similarity float,
  semantic_rank int,
  keyword_rank int,
  rrf_score float
)
language sql
stable
as $$
with input as (
  select websearch_to_tsquery('english', coalesce(p_query_text, '')) as query
),
semantic as (
  select
    dc.id,
    dc.document_id,
    d.file_name,
    dc.page_number,
    dc.content,
    1 - (dc.embedding <=> p_query_embedding) as similarity,
    row_number() over (order by dc.embedding <=> p_query_embedding asc) as rank_ix
  from public.document_chunks dc
  join public.documents d on d.id = dc.document_id
  where dc.workspace_id = p_workspace_id
    and d.workspace_id = p_workspace_id
    and dc.embedding is not null
  order by dc.embedding <=> p_query_embedding asc
  limit greatest(p_match_count * 4, 20)
),
keyword as (
  select
    dc.id,
    dc.document_id,
    d.file_name,
    dc.page_number,
    dc.content,
    ts_rank_cd(dc.fts, input.query) as keyword_score,
    row_number() over (order by ts_rank_cd(dc.fts, input.query) desc, dc.created_at desc) as rank_ix
  from input
  join public.document_chunks dc on dc.fts @@ input.query
  join public.documents d on d.id = dc.document_id
  where dc.workspace_id = p_workspace_id
    and d.workspace_id = p_workspace_id
  order by ts_rank_cd(dc.fts, input.query) desc, dc.created_at desc
  limit greatest(p_match_count * 4, 20)
),
merged as (
  select
    coalesce(s.document_id, k.document_id) as document_id,
    coalesce(s.file_name, k.file_name) as file_name,
    coalesce(s.page_number, k.page_number) as page_number,
    coalesce(s.content, k.content) as content,
    coalesce(s.similarity, 0::float) as similarity,
    s.rank_ix as semantic_rank,
    k.rank_ix as keyword_rank,
    (coalesce(p_semantic_weight / (p_rrf_k + s.rank_ix), 0::float)
      + coalesce(p_full_text_weight / (p_rrf_k + k.rank_ix), 0::float)) as rrf_score
  from semantic s
  full outer join keyword k on k.id = s.id
)
select
  document_id,
  file_name,
  page_number,
  content,
  similarity,
  semantic_rank,
  keyword_rank,
  rrf_score
from merged
order by rrf_score desc, similarity desc
limit p_match_count;
$$;
```

### Realtime setup

Enable Supabase Realtime on the `documents` table so the UI receives live status updates when Inngest finishes processing:

```sql
alter publication supabase_realtime add table documents;
```

### 4. Run locally

```bash
npm run dev
```

Open `http://localhost:3000` — you'll be redirected to `/login`. Use **1-Click Try Live Demo** to instantiate the recruiter demo user and seed workspaces immediately.

### 5. Run Inngest locally (for background ingestion dev)

```bash
npx inngest-cli@latest dev
```

This starts the Inngest dev server so `document/process` events from `/api/ingest` are handled by the `process-document` background function (`src/lib/inngest-functions.ts`) instead of timing out on large PDFs.

### 6. Run E2E tests

```bash
npx playwright test tests/demo-flow.spec.ts
```

Verifies the recruiter workflow: demo login → workspace load → chat question → clickable citation badge → Document Viewer opens with highlighted source.

<p align="center"><img src="public/readme/section-env.svg" alt="07 Environment Variables & Project Structure" width="100%"/></p>

| Variable | Required | Description | Example |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL | `https://abc123.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon (public) key | `eyJhbG...` |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key (server-only) | `eyJhbG...` |
| `GEMINI_API_KEY` | Yes | Google Gemini API key for embeddings + chat | `AIza...` |
| `LOG_LEVEL` | No | Pino log level (`debug`/`info`/`warn`/`error`) | `info` |
| `COHERE_API_KEY` | No | Cohere API key for cross-encoder reranking (`src/lib/rerank.ts`); optional with graceful RRF fallback | `...` |
| `UPSTASH_REDIS_REST_URL` | No | Upstash Redis REST URL for distributed rate limiting (`src/lib/ratelimit.ts`); optional with local fallback | `https://...upstash.io` |
| `UPSTASH_REDIS_REST_TOKEN` | No | Upstash Redis REST token for distributed rate limiting; optional with local fallback | `...` |
| `UPSTASH_VECTOR_REST_URL` | No | Upstash Vector REST URL for semantic caching (`src/lib/semantic-cache.ts`); optional with graceful fallback | `https://...upstash.io` |
| `UPSTASH_VECTOR_REST_TOKEN` | No | Upstash Vector REST token for semantic caching; optional with graceful fallback | `...` |
| `LLAMA_CLOUD_API_KEY` | No | LlamaCloud API key for complex PDF / OCR parsing (`src/lib/llamaparse.ts`); optional with Gemini inlineData fallback | `llx-...` |

Add all required variables in **Vercel Project Settings → Environment Variables**, then redeploy.

### Project Structure

```
src/
├── app/
│   ├── page.tsx                         # SaaS landing page (3D purple/yellow, spotlight tilt, animated pipeline)
│   ├── chat/page.tsx                    # 3-column enterprise RAG workspace
│   ├── share/[token]/page.tsx           # Public read-only shared chat page
│   ├── login/page.tsx                   # Login + 1-Click Demo CTA
│   ├── api/
│   │   ├── chat/route.ts                # RAG chat — streamText SSE + citations + compare mode
│   │   ├── demo/route.ts                # Demo user + workspace seeding
│   │   ├── documents/route.ts           # List/delete workspace documents + chunks
│   │   ├── health/route.ts              # GET /api/health — Supabase DB + uptime + latency
│   │   ├── ingest/route.ts              # Creates processing doc + triggers Inngest event
│   │   ├── inngest/route.ts             # Inngest serve handler — process-document worker
│   │   ├── sessions/route.ts            # Chat sessions GET/DELETE
│   │   ├── sessions/share/route.ts      # Create public share link for a chat session
│   │   ├── summarize/route.ts           # 1-click AI document summary
│   │   ├── usage/route.ts               # Workspace/message/token/cost usage
│   │   └── workspaces/route.ts          # Workspace creation (max 3 per user)
│   └── layout.tsx
├── components/
│   ├── Sidebar.tsx                      # Workspaces, chat history, compare toggle, analytics, uploads
│   ├── ChatPanel.tsx                    # Streaming chat, STT mic, TTS read-aloud, share/export
│   ├── DocumentViewer.tsx               # Golden-yellow viewer, highlight jump, summary, search
│   ├── AnalyticsModal.tsx               # RAG quality + token/cost analytics modal
│   ├── SpotlightTiltCard.tsx            # 3D tilt + spotlight hover card
│   └── AnimatedCounter.tsx              # Scroll-triggered metric counter
├── lib/
│   ├── gemini.ts                        # Google Gemini client (createGoogleGenerativeAI)
│   ├── inngest.ts                       # Pino-structured Inngest client
│   ├── inngest-functions.ts             # process-document background function
│   ├── logger.ts                        # Pino logger + secret redaction
│   ├── ratelimit.ts                     # Upstash Redis sliding-window rate limiter
│   ├── rerank.ts                        # Cohere cross-encoder rerank (rerank-v3.5)
│   ├── semantic-cache.ts                # Upstash Vector semantic cache
│   ├── llamaparse.ts                    # LlamaParse PDF/OCR parsing with Gemini fallback
│   └── audit.ts                         # Audit logging + workspace access helper
├── supabase/
│   └── migrations/
│       ├── 20261207_hybrid_search.sql
│       ├── 20261207_rbac_audit.sql
│       ├── 20261208_team_rls_policies.sql
│       ├── 20261209_token_tracking.sql
│       ├── 20261210_fix_rls_recursion.sql
│       ├── 20261211_chat_history.sql
│       ├── 20261212_public_share_sessions.sql
│       └── 20261213_revoke_public_rpc_execute.sql
└── tests/
    └── demo-flow.spec.ts                # Playwright E2E recruiter workflow
```

All checks pass cleanly on the current tree.

<p align="center"><img src="public/readme/section-cicd.svg" alt="08 CI/CD Pipeline & Docker Deployment" width="100%"/></p>

### GitHub Actions CI

The project uses GitHub Actions for continuous integration (`.github/workflows/ci.yml`):

| Job | Triggers | Steps |
|-----|----------|-------|
| `lint-and-build` | push / PR to `main` | `npm ci` → `npm run lint` → `npx next typegen` → `npx tsc --noEmit` → `npm run build` |
| `e2e-and-evals` | push / PR to `main` (after lint-and-build) | Playwright Chromium → E2E tests → RAG evals |

The `e2e-and-evals` job requires the following GitHub repository secrets to be configured under **Settings → Secrets and variables → Actions**:

| Secret | Required for | Description |
|--------|--------------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Playwright + Evals | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Playwright + Evals | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Playwright + Evals | Supabase service role key (server-only) |
| `GEMINI_API_KEY` | Evals | Google Gemini API key for LLM-as-a-Judge scoring |

### Docker

A multi-stage `Dockerfile` is provided for production deployment using Next.js standalone output:

```bash
# Build the image
docker build -t documind-ai .

# Run the container
docker run -p 3000:3000   -e NEXT_PUBLIC_SUPABASE_URL=...   -e NEXT_PUBLIC_SUPABASE_ANON_KEY=...   -e SUPABASE_SERVICE_ROLE_KEY=...   -e GEMINI_API_KEY=...   documind-ai
```

Required environment variables at runtime are the same as the GitHub secrets listed above, plus `LOG_LEVEL` (optional, defaults to `info`).

<p align="center">
  <img src="public/readme/footer-banner.svg" alt="DocuMind AI Closing Studio Banner" width="100%"/>
</p>
