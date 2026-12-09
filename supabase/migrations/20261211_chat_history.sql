-- Chat sessions and session_id association with messages
-- Enables multi-session chat history per workspace

create table if not exists public.chat_sessions (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null default 'Untitled Chat',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists chat_sessions_workspace_id_idx on public.chat_sessions(workspace_id);
create index if not exists chat_sessions_user_id_idx on public.chat_sessions(user_id);
create index if not exists chat_sessions_updated_at_idx on public.chat_sessions(updated_at desc);

alter table public.chat_sessions enable row level security;

-- Add session_id column to messages
alter table public.messages add column if not exists session_id uuid references public.chat_sessions(id) on delete cascade;

create index if not exists messages_session_id_idx on public.messages(session_id);

-- RLS policies for chat_sessions
create policy "chat_sessions_select_owner_or_member" on public.chat_sessions
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = chat_sessions.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
          )
        )
    )
  );

create policy "chat_sessions_insert_owner_or_member" on public.chat_sessions
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspaces w
      where w.id = chat_sessions.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
          )
        )
    )
  );

create policy "chat_sessions_update_owner_or_member" on public.chat_sessions
  for update
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = chat_sessions.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
          )
        )
    )
  );

create policy "chat_sessions_delete_owner_or_member" on public.chat_sessions
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = chat_sessions.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
          )
        )
    )
  );
