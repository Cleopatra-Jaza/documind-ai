-- Revoke direct RPC execution from public, anon, and authenticated roles
-- Ensures hybrid_match_document_chunks can only be called server-side via service_role after getWorkspaceAccess validation
revoke execute on function public.hybrid_match_document_chunks(uuid, text, vector, int, float, float, int) from public, anon, authenticated;
grant execute on function public.hybrid_match_document_chunks(uuid, text, vector, int, float, float, int) to service_role;
