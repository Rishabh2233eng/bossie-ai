alter table public.profiles
  add column if not exists suspended boolean not null default false,
  add column if not exists suspended_at timestamptz,
  add column if not exists suspended_reason text;

-- Users may update only these columns of their own profile. They can NOT touch suspended or email.
revoke update on public.profiles from authenticated;
grant update (full_name, country, state, city, preferred_language, experience_level, business_stage,
  budget_inr, industry, onboarding_completed, terms_accepted_at, privacy_accepted_at)
  on public.profiles to authenticated;

create table public.error_logs (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  detail text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index error_logs_idx on public.error_logs(resolved, created_at desc);
alter table public.error_logs enable row level security;
create policy "errors_admin_select" on public.error_logs for select using (public.is_admin());
create policy "errors_admin_update" on public.error_logs for update using (public.is_admin()) with check (public.is_admin());
create policy "errors_admin_delete" on public.error_logs for delete using (public.is_admin());
grant select, update, delete on public.error_logs to authenticated;
grant all on public.error_logs to service_role;

create table public.site_content (
  key text primary key check (key in ('faq','about')),
  value jsonb not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;
create policy "content_select_all" on public.site_content for select using (true);
create policy "content_admin_insert" on public.site_content for insert with check (public.is_admin());
create policy "content_admin_update" on public.site_content for update using (public.is_admin()) with check (public.is_admin());
create policy "content_admin_delete" on public.site_content for delete using (public.is_admin());
grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;

create or replace function public.admin_usage_summary(days int default 7)
returns table(day date, feature text, calls bigint, prompt_tokens bigint, completion_tokens bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query
    select (l.created_at at time zone 'Asia/Kolkata')::date, l.feature, count(*)::bigint,
           coalesce(sum(l.prompt_tokens), 0)::bigint, coalesce(sum(l.completion_tokens), 0)::bigint
    from public.ai_usage_logs l
    where l.created_at >= now() - make_interval(days => days)
    group by 1, 2 order by 1 desc, 2;
end $$;

create or replace function public.admin_top_users(days int default 7, lim int default 10)
returns table(user_id uuid, email text, calls bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query
    select l.user_id, p.email, count(*)::bigint
    from public.ai_usage_logs l left join public.profiles p on p.id = l.user_id
    where l.created_at >= now() - make_interval(days => days)
    group by l.user_id, p.email order by 3 desc limit lim;
end $$;

revoke all on function public.admin_usage_summary(int) from public, anon;
revoke all on function public.admin_top_users(int, int) from public, anon;
grant execute on function public.admin_usage_summary(int) to authenticated;
grant execute on function public.admin_top_users(int, int) to authenticated;
