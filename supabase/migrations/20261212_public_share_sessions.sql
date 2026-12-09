-- Public share sessions for chat transcripts
alter table public.chat_sessions
  add column if not exists is_public boolean not null default false,
  add column if not exists share_token text unique;

create index if not exists chat_sessions_share_token_idx on public.chat_sessions(share_token) where share_token is not null;