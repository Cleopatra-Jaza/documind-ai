-- Token usage tracking for enterprise cost observability
-- Tracks token consumption and estimated cost per workspace/user/model

create table if not exists public.workspace_usage_logs (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  model text not null, -- e.g. gemini-2.5-flash
  prompt_tokens int default 0,
  completion_tokens int default 0,
  total_tokens int default 0,
  estimated_cost_usd float8 default 0,
  created_at timestamptz default now()
);

create index if not exists workspace_usage_logs_workspace_id_idx
  on public.workspace_usage_logs (workspace_id);
create index if not exists workspace_usage_logs_user_id_idx
  on public.workspace_usage_logs (user_id);
create index if not exists workspace_usage_logs_created_at_idx
  on public.workspace_usage_logs (created_at desc);

alter table public.workspace_usage_logs enable row level security;

create policy "workspace_usage_logs_select_owner_or_member" on public.workspace_usage_logs
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = workspace_usage_logs.workspace_id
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

-- System/service role inserts usage logs (RLS bypassed for service role key)
-- No insert policy for authenticated users; usage entries are system-generated.
