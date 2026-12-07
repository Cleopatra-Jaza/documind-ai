-- Audit logging and workspace member access control
-- Adds workspace_members table for multi-user workspace access and audit_logs for action tracking

create table if not exists public.workspace_members (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  role text not null default 'viewer', -- admin | editor | viewer
  invited_by uuid references auth.users(id),
  invited_at timestamptz default now(),
  unique (workspace_id, user_id)
);

create index if not exists workspace_members_workspace_id_idx
  on public.workspace_members (workspace_id);
create index if not exists workspace_members_user_id_idx
  on public.workspace_members (user_id);

create table if not exists public.audit_logs (
  id uuid default gen_random_uuid() primary key,
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete set null,
  action text not null, -- document.upload | document.delete | member.invite | member.remove | member.update
  target_type text, -- document | workspace | member
  target_id uuid,
  metadata jsonb default '{}',
  created_at timestamptz default now()
);

create index if not exists audit_logs_workspace_id_idx
  on public.audit_logs (workspace_id);
create index if not exists audit_logs_created_at_idx
  on public.audit_logs (created_at desc);
