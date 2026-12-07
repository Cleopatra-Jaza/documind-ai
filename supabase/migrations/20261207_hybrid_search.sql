-- Hybrid search migration: pgvector + full-text search with Reciprocal Rank Fusion (RRF)
-- Adds tsvector FTS column/index to document_chunks and exposes hybrid_match_document_chunks RPC.

alter table if exists public.document_chunks
  add column if not exists fts tsvector
  generated always as (to_tsvector('english', coalesce(content, ''))) stored;

create index if not exists document_chunks_fts_idx
  on public.document_chunks using gin (fts);

create index if not exists document_chunks_workspace_id_idx
  on public.document_chunks (workspace_id);

create index if not exists document_chunks_document_id_idx
  on public.document_chunks (document_id);

-- Optional vector index for cosine distance (safe if embedding dimension is fixed)
-- create index if not exists document_chunks_embedding_ivfflat_idx
--   on public.document_chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100);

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
