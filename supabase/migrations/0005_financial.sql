create table public.financial_models (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null unique references public.business_ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Base model',
  inputs jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index financial_models_user_idx on public.financial_models(user_id);
create trigger financial_models_updated before update on public.financial_models
  for each row execute function public.set_updated_at();

alter table public.financial_models enable row level security;

create policy "financial_owner_all" on public.financial_models
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
create policy "financial_admin_select" on public.financial_models
  for select using (public.is_admin());

grant select, insert, update, delete on public.financial_models to authenticated;
