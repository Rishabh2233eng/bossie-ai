-- Admins no longer read users' private business content directly.
drop policy if exists "ideas_admin_select" on public.business_ideas;
drop policy if exists "analyses_admin_select" on public.business_analyses;
drop policy if exists "competitors_admin_select" on public.competitors;
drop policy if exists "financial_admin_select" on public.financial_models;
drop policy if exists "tasks_admin_select" on public.startup_tasks;
drop policy if exists "plans_admin_select" on public.business_plans;
drop policy if exists "decks_admin_select" on public.pitch_decks;
drop policy if exists "brand_admin_select" on public.brand_assets;
drop policy if exists "docs_admin_select" on public.generated_documents;

-- The admin overview needs only a number, not the rows.
create or replace function public.admin_idea_count() returns bigint
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return (select count(*) from public.business_ideas);
end $$;
revoke all on function public.admin_idea_count() from public, anon;
grant execute on function public.admin_idea_count() to authenticated;

create index if not exists business_ideas_user_status_idx on public.business_ideas(user_id, status);
create index if not exists audit_logs_created_idx on public.audit_logs(created_at desc);
