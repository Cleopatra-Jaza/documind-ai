-- Fix recursive RLS between workspaces and workspace_members
-- SECURITY DEFINER helper functions bypass RLS to prevent infinite recursion
-- when policies on one table query the other table.

-- Drop existing policies that reference other RLS-protected tables directly
drop policy if exists "workspaces_select_owner_or_member" on public.workspaces;
drop policy if exists "workspaces_insert_owner" on public.workspaces;
drop policy if exists "workspaces_update_owner_or_admin" on public.workspaces;
drop policy if exists "workspaces_delete_owner" on public.workspaces;
drop policy if exists "documents_select_owner_or_member" on public.documents;
drop policy if exists "documents_insert_owner_or_editor_admin" on public.documents;
drop policy if exists "documents_update_owner_or_editor_admin" on public.documents;
drop policy if exists "documents_delete_owner_or_editor_admin" on public.documents;
drop policy if exists "document_chunks_select_owner_or_member" on public.document_chunks;
drop policy if exists "document_chunks_insert_owner_or_editor_admin" on public.document_chunks;
drop policy if exists "document_chunks_update_owner_or_editor_admin" on public.document_chunks;
drop policy if exists "document_chunks_delete_owner_or_editor_admin" on public.document_chunks;
drop policy if exists "messages_select_owner_or_member" on public.messages;
drop policy if exists "messages_insert_owner_or_member" on public.messages;
drop policy if exists "messages_update_owner_or_editor_admin" on public.messages;
drop policy if exists "messages_delete_owner_or_editor_admin" on public.messages;
drop policy if exists "workspace_members_select_member" on public.workspace_members;
drop policy if exists "workspace_members_insert_owner_or_admin" on public.workspace_members;
drop policy if exists "workspace_members_update_owner_or_admin" on public.workspace_members;
drop policy if exists "workspace_members_delete_owner_or_admin" on public.workspace_members;
drop policy if exists "audit_logs_select_owner_or_member" on public.audit_logs;

-- SECURITY DEFINER helper functions (bypass RLS to prevent recursion)
create or replace function public.is_workspace_owner(workspace_id uuid, user_id uuid)
returns boolean
language sql
security definer
as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = workspace_id and w.user_id = user_id
  );
$$;

create or replace function public.is_workspace_member(workspace_id uuid, user_id uuid)
returns boolean
language sql
security definer
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = workspace_id and wm.user_id = user_id
  );
$$;

create or replace function public.is_workspace_admin(workspace_id uuid, user_id uuid)
returns boolean
language sql
security definer
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = workspace_id and wm.user_id = user_id and wm.role = 'admin'
  );
$$;

create or replace function public.is_workspace_editor_or_admin(workspace_id uuid, user_id uuid)
returns boolean
language sql
security definer
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = workspace_id and wm.user_id = user_id and wm.role in ('admin', 'editor')
  );
$$;

grant execute on function public.is_workspace_owner(uuid, uuid) to authenticated;
grant execute on function public.is_workspace_member(uuid, uuid) to authenticated;
grant execute on function public.is_workspace_admin(uuid, uuid) to authenticated;
grant execute on function public.is_workspace_editor_or_admin(uuid, uuid) to authenticated;

-- ============================================
-- workspaces RLS
-- ============================================

create policy "workspaces_select_owner_or_member" on public.workspaces
  for select
  to authenticated
  using (
    public.is_workspace_owner(workspaces.id, auth.uid())
    or public.is_workspace_member(workspaces.id, auth.uid())
  );

create policy "workspaces_insert_owner" on public.workspaces
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "workspaces_update_owner_or_admin" on public.workspaces
  for update
  to authenticated
  using (
    public.is_workspace_owner(workspaces.id, auth.uid())
    or public.is_workspace_admin(workspaces.id, auth.uid())
  );

create policy "workspaces_delete_owner" on public.workspaces
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================
-- documents RLS
-- ============================================

create policy "documents_select_owner_or_member" on public.documents
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = documents.workspace_id
        and (
          public.is_workspace_owner(w.id, auth.uid())
          or public.is_workspace_member(w.id, auth.uid())
        )
    )
  );

create policy "documents_insert_owner_or_editor_admin" on public.documents
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspaces w
      where w.id = documents.workspace_id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_editor_or_admin(w.id, auth.uid())
        )
    )
  );

create policy "documents_update_owner_or_editor_admin" on public.documents
  for update
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = documents.workspace_id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_editor_or_admin(w.id, auth.uid())
        )
    )
  );

create policy "documents_delete_owner_or_editor_admin" on public.documents
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = documents.workspace_id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_editor_or_admin(w.id, auth.uid())
        )
    )
  );

-- ============================================
-- document_chunks RLS
-- ============================================

create policy "document_chunks_select_owner_or_member" on public.document_chunks
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      join public.documents d on d.id = document_chunks.document_id
      where d.workspace_id = w.id
        and (
          public.is_workspace_owner(w.id, auth.uid())
          or public.is_workspace_member(w.id, auth.uid())
        )
    )
  );

create policy "document_chunks_insert_owner_or_editor_admin" on public.document_chunks
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspaces w
      join public.documents d on d.id = document_chunks.document_id
      where d.workspace_id = w.id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_editor_or_admin(w.id, auth.uid())
        )
    )
  );

create policy "document_chunks_update_owner_or_editor_admin" on public.document_chunks
  for update
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      join public.documents d on d.id = document_chunks.document_id
      where d.workspace_id = w.id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_editor_or_admin(w.id, auth.uid())
        )
    )
  );

create policy "document_chunks_delete_owner_or_editor_admin" on public.document_chunks
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      join public.documents d on d.id = document_chunks.document_id
      where d.workspace_id = w.id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_editor_or_admin(w.id, auth.uid())
        )
    )
  );

-- ============================================
-- messages RLS
-- ============================================

create policy "messages_select_owner_or_member" on public.messages
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = messages.workspace_id
        and (
          public.is_workspace_owner(w.id, auth.uid())
          or public.is_workspace_member(w.id, auth.uid())
        )
    )
  );

create policy "messages_insert_owner_or_member" on public.messages
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspaces w
      where w.id = messages.workspace_id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_member(w.id, auth.uid())
        )
    )
  );

create policy "messages_update_owner_or_editor_admin" on public.messages
  for update
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = messages.workspace_id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_editor_or_admin(w.id, auth.uid())
        )
    )
  );

create policy "messages_delete_owner_or_editor_admin" on public.messages
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = messages.workspace_id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_editor_or_admin(w.id, auth.uid())
        )
    )
  );

-- ============================================
-- workspace_members RLS
-- ============================================

create policy "workspace_members_select_member" on public.workspace_members
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = workspace_members.workspace_id
        and (
          public.is_workspace_owner(w.id, auth.uid())
          or public.is_workspace_member(w.id, auth.uid())
        )
    )
  );

create policy "workspace_members_insert_owner_or_admin" on public.workspace_members
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspaces w
      where w.id = workspace_members.workspace_id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_admin(w.id, auth.uid())
        )
    )
  );

create policy "workspace_members_update_owner_or_admin" on public.workspace_members
  for update
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = workspace_members.workspace_id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_admin(w.id, auth.uid())
        )
    )
  );

create policy "workspace_members_delete_owner_or_admin" on public.workspace_members
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = workspace_members.workspace_id
        and (
          w.user_id = auth.uid()
          or public.is_workspace_admin(w.id, auth.uid())
        )
    )
  );

-- ============================================
-- audit_logs RLS
-- ============================================

create policy "audit_logs_select_owner_or_member" on public.audit_logs
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = audit_logs.workspace_id
        and (
          public.is_workspace_owner(w.id, auth.uid())
          or public.is_workspace_member(w.id, auth.uid())
        )
    )
  );

-- System/service role inserts audit logs (RLS bypassed for service role key)
-- No insert policy for authenticated users; audit entries are system-generated.
