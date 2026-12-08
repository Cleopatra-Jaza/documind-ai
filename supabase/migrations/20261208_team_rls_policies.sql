-- Team RBAC and audit logging policies
-- Enables workspace members (admin/editor/viewer) to access workspace resources,
-- not just the workspace owner.
-- Restricts write/delete on documents/document_chunks to owner/admin/editor roles
-- (viewer is read-only).

-- Enable RLS on all tables (idempotent)
alter table public.workspaces enable row level security;
alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
alter table public.messages enable row level security;
alter table public.workspace_members enable row level security;
alter table public.audit_logs enable row level security;

-- ============================================
-- workspaces RLS
-- ============================================

-- Owners and members can view workspaces they belong to
create policy "workspaces_select_owner_or_member" on public.workspaces
  for select
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = workspaces.id
        and wm.user_id = auth.uid()
    )
  );

-- Only owners can insert workspaces (handled by API)
create policy "workspaces_insert_owner" on public.workspaces
  for insert
  to authenticated
  with check (auth.uid() = user_id);

-- Owners and admins can update workspaces
create policy "workspaces_update_owner_or_admin" on public.workspaces
  for update
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = workspaces.id
        and wm.user_id = auth.uid()
        and wm.role = 'admin'
    )
  );

-- Only owners can delete workspaces
create policy "workspaces_delete_owner" on public.workspaces
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================
-- documents RLS
-- ============================================

-- Owners and members can view documents in their workspace
create policy "documents_select_owner_or_member" on public.documents
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = documents.workspace_id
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

-- Owners and admins/editors can insert documents (viewer is read-only)
create policy "documents_insert_owner_or_editor_admin" on public.documents
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspaces w
      where w.id = documents.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

-- Owners and admins/editors can update documents (viewer is read-only)
create policy "documents_update_owner_or_editor_admin" on public.documents
  for update
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = documents.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

-- Owners and admins/editors can delete documents (viewer is read-only)
create policy "documents_delete_owner_or_editor_admin" on public.documents
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = documents.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

-- ============================================
-- document_chunks RLS
-- ============================================

-- Owners and members can view chunks in their workspace
create policy "document_chunks_select_owner_or_member" on public.document_chunks
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      join public.documents d on d.id = document_chunks.document_id
      where d.workspace_id = w.id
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

-- Owners and admins/editors can insert chunks (viewer is read-only)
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
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

-- Owners and admins/editors can update chunks (viewer is read-only)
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
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

-- Owners and admins/editors can delete chunks (viewer is read-only)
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
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

-- ============================================
-- messages RLS
-- ============================================

-- Owners and members can view messages in their workspace
create policy "messages_select_owner_or_member" on public.messages
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = messages.workspace_id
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

-- All authenticated workspace members can insert messages (chat)
create policy "messages_insert_owner_or_member" on public.messages
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspaces w
      where w.id = messages.workspace_id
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

-- Owners and admins/editors can update messages
create policy "messages_update_owner_or_editor_admin" on public.messages
  for update
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = messages.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

-- Owners and admins/editors can delete messages
create policy "messages_delete_owner_or_editor_admin" on public.messages
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = messages.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role in ('admin', 'editor')
          )
        )
    )
  );

-- ============================================
-- workspace_members RLS
-- ============================================

-- Members of a workspace can view the member list
create policy "workspace_members_select_member" on public.workspace_members
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = workspace_members.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm2
            where wm2.workspace_id = w.id
              and wm2.user_id = auth.uid()
          )
        )
    )
  );

-- Only owners and admins can insert members
create policy "workspace_members_insert_owner_or_admin" on public.workspace_members
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.workspaces w
      where w.id = workspace_members.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role = 'admin'
          )
        )
    )
  );

-- Only owners and admins can update members
create policy "workspace_members_update_owner_or_admin" on public.workspace_members
  for update
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = workspace_members.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role = 'admin'
          )
        )
    )
  );

-- Only owners and admins can delete members
create policy "workspace_members_delete_owner_or_admin" on public.workspace_members
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = workspace_members.workspace_id
        and (
          w.user_id = auth.uid()
          or exists (
            select 1 from public.workspace_members wm
            where wm.workspace_id = w.id
              and wm.user_id = auth.uid()
              and wm.role = 'admin'
          )
        )
    )
  );

-- ============================================
-- audit_logs RLS
-- ============================================

-- Workspace owners and members can read audit logs
create policy "audit_logs_select_owner_or_member" on public.audit_logs
  for select
  to authenticated
  using (
    exists (
      select 1 from public.workspaces w
      where w.id = audit_logs.workspace_id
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

-- System/service role inserts audit logs (RLS bypassed for service role key)
-- No insert policy for authenticated users; audit entries are system-generated.
