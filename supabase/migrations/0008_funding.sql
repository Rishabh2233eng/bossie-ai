create table public.funding_sources (
  id uuid primary key default gen_random_uuid(),
  organization text not null check (char_length(organization) between 1 and 200),
  name text not null check (char_length(name) between 1 and 200),
  funding_type text not null check (funding_type in
    ('angel','vc','government_scheme','grant','incubator','accelerator','crowdfunding','bank_finance','corporate_program')),
  industries text[] not null default '{}',
  stages text[] not null default '{}',
  states text[] not null default '{}',
  eligibility text not null default '' check (char_length(eligibility) <= 3000),
  geographic_notes text check (char_length(geographic_notes) <= 1000),
  min_amount_inr numeric(16,2) check (min_amount_inr >= 0),
  max_amount_inr numeric(16,2) check (max_amount_inr >= 0),
  deadline date,
  website_url text not null,
  application_url text,
  source_name text,
  source_url text,
  last_verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  status text not null default 'draft' check (status in ('draft','verified','archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (min_amount_inr is null or max_amount_inr is null or min_amount_inr <= max_amount_inr),
  check (status <> 'verified' or (source_name is not null and source_url is not null and last_verified_at is not null))
);
create index funding_sources_status_idx on public.funding_sources(status, funding_type);
create trigger funding_sources_updated before update on public.funding_sources
  for each row execute function public.set_updated_at();

create table public.funding_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  funding_source_id uuid not null references public.funding_sources(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (idea_id, funding_source_id)
);
create index funding_matches_user_idx on public.funding_matches(user_id);

alter table public.funding_sources enable row level security;
alter table public.funding_matches enable row level security;

create policy "funding_select_verified_or_admin" on public.funding_sources
  for select using (status = 'verified' or public.is_admin());
create policy "funding_admin_insert" on public.funding_sources
  for insert with check (public.is_admin());
create policy "funding_admin_update" on public.funding_sources
  for update using (public.is_admin()) with check (public.is_admin());
create policy "funding_admin_delete" on public.funding_sources
  for delete using (public.is_admin());

create policy "fmatches_owner_all" on public.funding_matches for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));

-- Admins record their changes in the audit log
create policy "audit_admin_insert" on public.audit_logs
  for insert with check (public.is_admin() and actor_id = auth.uid());

grant select, insert, update, delete on public.funding_sources to authenticated;
grant select, insert, update, delete on public.funding_matches to authenticated;
grant insert on public.audit_logs to authenticated;
