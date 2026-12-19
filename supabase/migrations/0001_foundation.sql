create extension if not exists pgcrypto;

create type public.app_role as enum ('user', 'admin');

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  country text not null default 'India',
  state text,
  city text,
  preferred_language text not null default 'en',
  experience_level text check (experience_level in ('none','beginner','intermediate','experienced')),
  business_stage text check (business_stage in ('idea','validating','building','launched','scaling')),
  budget_inr numeric(14,2) check (budget_inr >= 0),
  industry text,
  onboarding_completed boolean not null default false,
  terms_accepted_at timestamptz,
  privacy_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null default 'user',
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
create index user_roles_user_idx on public.user_roles(user_id);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_roles where user_id = auth.uid() and role = 'admin'
  );
$$;

create table public.business_ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 5000),
  industry text,
  target_location text,
  status text not null default 'draft'
    check (status in ('draft','interviewing','analyzed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index business_ideas_user_idx on public.business_ideas(user_id, created_at desc);
create trigger business_ideas_updated before update on public.business_ideas
  for each row execute function public.set_updated_at();

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_actor_idx on public.audit_logs(actor_id, created_at desc);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  consent timestamptz := nullif(new.raw_user_meta_data->>'consent_at', '')::timestamptz;
begin
  insert into public.profiles (id, email, full_name, terms_accepted_at, privacy_accepted_at)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', consent, consent)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user')
  on conflict (user_id, role) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.business_ideas enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles_select_own_or_admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "roles_select_own_or_admin" on public.user_roles for select using (user_id = auth.uid() or public.is_admin());
create policy "roles_admin_insert" on public.user_roles for insert with check (public.is_admin());
create policy "roles_admin_update" on public.user_roles for update using (public.is_admin());
create policy "roles_admin_delete" on public.user_roles for delete using (public.is_admin());
create policy "ideas_owner_all" on public.business_ideas for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "ideas_admin_select" on public.business_ideas for select using (public.is_admin());
create policy "audit_admin_select" on public.audit_logs for select using (public.is_admin());

grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.user_roles to authenticated;
grant select, insert, update, delete on public.business_ideas to authenticated;
grant select on public.audit_logs to authenticated;
grant execute on function public.is_admin() to authenticated;
