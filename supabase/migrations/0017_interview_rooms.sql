create table public.interview_rooms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create index interview_rooms_idea_idx on public.interview_rooms(idea_id, created_at desc);
alter table public.interview_rooms enable row level security;
create policy "rooms_owner_all" on public.interview_rooms for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
grant select, insert, update, delete on public.interview_rooms to authenticated;
grant all on public.interview_rooms to service_role;
