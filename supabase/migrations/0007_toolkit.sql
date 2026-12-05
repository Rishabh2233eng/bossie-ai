create table public.business_plans (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  version int not null default 1,
  content jsonb not null,
  model text,
  created_at timestamptz not null default now()
);
create index business_plans_idea_idx on public.business_plans(idea_id, created_at desc);

create table public.pitch_decks (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  version int not null default 1,
  content jsonb not null,
  model text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);
create index pitch_decks_idea_idx on public.pitch_decks(idea_id, created_at desc);
create trigger pitch_decks_updated before update on public.pitch_decks
  for each row execute function public.set_updated_at();

create table public.brand_assets (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_type text not null check (asset_type in ('names','branding','marketing')),
  version int not null default 1,
  content jsonb not null,
  model text,
  created_at timestamptz not null default now()
);
create index brand_assets_idea_idx on public.brand_assets(idea_id, asset_type, created_at desc);

create table public.generated_documents (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('plan','deck','names','branding','marketing')),
  title text not null check (char_length(title) <= 300),
  source_id uuid not null,
  created_at timestamptz not null default now()
);
create index generated_documents_user_idx on public.generated_documents(user_id, created_at desc);

alter table public.business_plans enable row level security;
alter table public.pitch_decks enable row level security;
alter table public.brand_assets enable row level security;
alter table public.generated_documents enable row level security;

create policy "plans_owner_all" on public.business_plans for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
create policy "plans_admin_select" on public.business_plans for select using (public.is_admin());

create policy "decks_owner_all" on public.pitch_decks for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
create policy "decks_admin_select" on public.pitch_decks for select using (public.is_admin());

create policy "brand_owner_all" on public.brand_assets for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
create policy "brand_admin_select" on public.brand_assets for select using (public.is_admin());

create policy "docs_owner_all" on public.generated_documents for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
create policy "docs_admin_select" on public.generated_documents for select using (public.is_admin());

grant select, insert, update, delete on public.business_plans to authenticated;
grant select, insert, update, delete on public.pitch_decks to authenticated;
grant select, insert, update, delete on public.brand_assets to authenticated;
grant select, insert, update, delete on public.generated_documents to authenticated;
