create table public.startup_tasks (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  notes text check (char_length(notes) <= 2000),
  due_date date,
  status text not null default 'todo' check (status in ('todo','done')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index startup_tasks_idea_idx on public.startup_tasks(idea_id, status, due_date);
create index startup_tasks_user_idx on public.startup_tasks(user_id);
create trigger startup_tasks_updated before update on public.startup_tasks
  for each row execute function public.set_updated_at();

alter table public.startup_tasks enable row level security;

create policy "tasks_owner_all" on public.startup_tasks
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
create policy "tasks_admin_select" on public.startup_tasks
  for select using (public.is_admin());

grant select, insert, update, delete on public.startup_tasks to authenticated;
