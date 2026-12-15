create table public.outreach_candidates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  source_url text not null check (char_length(source_url) <= 1000),
  title text check (char_length(title) <= 200),
  snippet text check (char_length(snippet) <= 400),
  status text not null default 'found' check (status in ('found','suggested','rejected','added','dismissed')),
  organization text check (char_length(organization) <= 150),
  investor_type text,
  email text check (char_length(email) <= 200),
  linkedin_url text,
  website_url text,
  evidence text check (char_length(evidence) <= 400),
  reject_reason text check (char_length(reject_reason) <= 200),
  contact_id uuid references public.outreach_contacts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index outreach_candidates_uq on public.outreach_candidates(idea_id, source_url);
create index outreach_candidates_idx on public.outreach_candidates(idea_id, status, created_at desc);
create trigger outreach_candidates_updated before update on public.outreach_candidates for each row execute function public.set_updated_at();

alter table public.outreach_candidates enable row level security;
create policy "ocand_owner_all" on public.outreach_candidates for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
grant select, insert, update, delete on public.outreach_candidates to authenticated;
grant all on public.outreach_candidates to service_role;
