create table public.business_analyses (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  version int not null default 1,
  preliminary boolean not null default false,
  report jsonb not null,
  model text,
  created_at timestamptz not null default now()
);
create index business_analyses_idea_idx on public.business_analyses(idea_id, created_at desc);
create index business_analyses_user_idx on public.business_analyses(user_id, created_at desc);

create table public.competitors (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.business_analyses(id) on delete cascade,
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  competitor_type text check (competitor_type in ('direct','indirect','substitute')),
  description text,
  strengths text,
  weaknesses text,
  label text not null default 'ai_estimate',
  verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index competitors_idea_idx on public.competitors(idea_id);

alter table public.business_analyses enable row level security;
alter table public.competitors enable row level security;

create policy "analyses_owner_all" on public.business_analyses
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
create policy "analyses_admin_select" on public.business_analyses
  for select using (public.is_admin());

create policy "competitors_owner_all" on public.competitors
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
create policy "competitors_admin_select" on public.competitors
  for select using (public.is_admin());

grant select, insert, update, delete on public.business_analyses to authenticated;
grant select, insert, update, delete on public.competitors to authenticated;
