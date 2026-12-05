create table public.interviews (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null unique references public.business_ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active','completed')),
  answers jsonb not null default '{}'::jsonb,
  progress int not null default 0 check (progress between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index interviews_user_idx on public.interviews(user_id);
create trigger interviews_updated before update on public.interviews
  for each row execute function public.set_updated_at();

create table public.interview_messages (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) between 1 and 6000),
  created_at timestamptz not null default now()
);
create index interview_messages_idx on public.interview_messages(interview_id, created_at);

create table public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null,
  model text,
  prompt_tokens int,
  completion_tokens int,
  created_at timestamptz not null default now()
);
create index ai_usage_user_idx on public.ai_usage_logs(user_id, created_at desc);

alter table public.interviews enable row level security;
alter table public.interview_messages enable row level security;
alter table public.ai_usage_logs enable row level security;

create policy "interviews_owner_all" on public.interviews
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));

create policy "messages_owner_all" on public.interview_messages
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.interviews i where i.id = interview_id and i.user_id = auth.uid()));

create policy "usage_select_own_or_admin" on public.ai_usage_logs
  for select using (user_id = auth.uid() or public.is_admin());
create policy "usage_insert_own" on public.ai_usage_logs
  for insert with check (user_id = auth.uid());

grant select, insert, update, delete on public.interviews to authenticated;
grant select, insert, update, delete on public.interview_messages to authenticated;
grant select, insert on public.ai_usage_logs to authenticated;
