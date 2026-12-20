-- Bossie AI production setup (generated). Run ONCE on a NEW, empty project.

-- ===== 0001_foundation.sql =====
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

-- ===== 0002_auth_onboarding.sql =====
-- Consent timestamps (DPDP-aligned consent records)
alter table public.profiles
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists privacy_accepted_at timestamptz;

-- Capture consent given at signup (stored in auth metadata by the signup action)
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

-- ===== 0003_ideas_interview.sql =====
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

-- ===== 0004_analysis.sql =====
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

-- ===== 0005_financial.sql =====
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

-- ===== 0006_tasks_milestones.sql =====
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

-- ===== 0007_toolkit.sql =====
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

-- ===== 0008_funding.sql =====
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

-- ===== 0009_billing.sql =====
create table public.plans (
  code text primary key check (code ~ '^[a-z_]{1,30}$'),
  name text not null,
  tagline text not null default '',
  price_inr int not null default 0 check (price_inr >= 0),
  active boolean not null default true,
  sort_order int not null default 0,
  max_ideas int not null default 1 check (max_ideas >= 1),
  ai_messages_per_day int not null default 30 check (ai_messages_per_day >= 1),
  reports_per_day int not null default 1 check (reports_per_day >= 1),
  features text[] not null default '{}',
  feature_list text[] not null default '{}',
  razorpay_plan_id text,
  razorpay_plan_amount_paise int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger plans_updated before update on public.plans
  for each row execute function public.set_updated_at();

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  plan_code text not null references public.plans(code),
  status text not null check (status in
    ('created','authenticated','active','pending','halted','cancelled','completed','expired','paused')),
  razorpay_subscription_id text unique,
  razorpay_plan_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger subscriptions_updated before update on public.subscriptions
  for each row execute function public.set_updated_at();

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  razorpay_payment_id text not null unique,
  razorpay_subscription_id text,
  amount_paise bigint not null check (amount_paise >= 0),
  currency text not null default 'INR',
  status text not null,
  method text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index payments_user_idx on public.payments(user_id, paid_at desc);

create table public.webhook_events (
  event_id text primary key,
  event text,
  created_at timestamptz not null default now()
);

alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.webhook_events enable row level security;

create policy "plans_select" on public.plans for select using (active or public.is_admin());
create policy "plans_admin_insert" on public.plans for insert with check (public.is_admin());
create policy "plans_admin_update" on public.plans for update using (public.is_admin()) with check (public.is_admin());
create policy "plans_admin_delete" on public.plans for delete using (public.is_admin());

create policy "subs_select_own_or_admin" on public.subscriptions for select using (user_id = auth.uid() or public.is_admin());
create policy "payments_select_own_or_admin" on public.payments for select using (user_id = auth.uid() or public.is_admin());

-- Users can only READ subscriptions and payments. Only the server (service key) can write them.
grant select on public.plans to anon, authenticated;
grant insert, update, delete on public.plans to authenticated;
grant select on public.subscriptions to authenticated;
grant select on public.payments to authenticated;
grant all on public.plans, public.subscriptions, public.payments, public.webhook_events to service_role;

insert into public.plans (code, name, tagline, price_inr, sort_order, max_ideas, ai_messages_per_day, reports_per_day, features, feature_list) values
('free', 'Free', 'Try the basics with one idea.', 0, 1, 1, 30, 1, '{}',
  array['One active business idea','AI interview (30 AI messages per day)','Business analysis (1 report per day)','Startup dashboard and task tracking']),
('starter', 'Starter', 'Everything to plan your launch.', 499, 2, 1, 100, 3, array['business_plan','branding','marketing','financial_planning','funding'],
  array['One active business idea','100 AI messages and 3 reports per day','Business plan with PDF export','Financial planning','Branding and marketing toolkit','Funding discovery']),
('professional', 'Professional', 'For founders ready to raise and scale.', 1499, 3, 5, 300, 10, array['business_plan','branding','marketing','financial_planning','funding','pitch_deck'],
  array['Up to 5 active business ideas','300 AI messages and 10 reports per day','Everything in Starter','Pitch deck with PDF and PowerPoint export'])
on conflict (code) do nothing;

-- ===== 0010_admin.sql =====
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

-- ===== 0011_privacy.sql =====
-- CONSENT RECORDS (append-only for users)
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('terms','privacy')),
  version text not null check (char_length(version) between 1 and 60),
  created_at timestamptz not null default now()
);
create index consents_user_idx on public.consents(user_id, created_at desc);
alter table public.consents enable row level security;
create policy "consents_select_own_or_admin" on public.consents for select using (user_id = auth.uid() or public.is_admin());
create policy "consents_insert_own" on public.consents for insert with check (user_id = auth.uid());
revoke all on public.consents from anon, authenticated;
grant select on public.consents to authenticated;
grant insert (user_id, purpose, version) on public.consents to authenticated;
grant all on public.consents to service_role;

insert into public.consents (user_id, purpose, version, created_at)
select id, 'terms', 'pre-module-11', terms_accepted_at from public.profiles where terms_accepted_at is not null;
insert into public.consents (user_id, purpose, version, created_at)
select id, 'privacy', 'pre-module-11', privacy_accepted_at from public.profiles where privacy_accepted_at is not null;

-- New signups: record consent with the policy version sent by the signup form
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  consent timestamptz := nullif(new.raw_user_meta_data->>'consent_at', '')::timestamptz;
  ver text := coalesce(nullif(new.raw_user_meta_data->>'policy_version', ''), 'unknown');
begin
  insert into public.profiles (id, email, full_name, terms_accepted_at, privacy_accepted_at)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', consent, consent)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user')
  on conflict (user_id, role) do nothing;
  if consent is not null then
    insert into public.consents (user_id, purpose, version, created_at)
    values (new.id, 'terms', left(ver, 60), consent), (new.id, 'privacy', left(ver, 60), consent);
  end if;
  return new;
end;
$$;

-- DATA REQUESTS (correction, deletion, grievance)
create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  type text not null check (type in ('correction','deletion','grievance')),
  details text check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open','in_progress','completed','rejected','cancelled')),
  admin_note text check (char_length(admin_note) <= 1000),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index data_requests_status_idx on public.data_requests(status, created_at desc);
create index data_requests_user_idx on public.data_requests(user_id);
create unique index data_requests_one_open_deletion on public.data_requests(user_id)
  where type = 'deletion' and status in ('open','in_progress');
alter table public.data_requests enable row level security;
create policy "requests_select_own_or_admin" on public.data_requests for select using (user_id = auth.uid() or public.is_admin());
create policy "requests_insert_own" on public.data_requests for insert with check (user_id = auth.uid() and status = 'open');
create policy "requests_admin_update" on public.data_requests for update using (public.is_admin()) with check (public.is_admin());
revoke all on public.data_requests from anon, authenticated;
grant select on public.data_requests to authenticated;
grant insert (user_id, type, details) on public.data_requests to authenticated;
grant update (status, admin_note, resolved_by, resolved_at, details) on public.data_requests to authenticated;
grant all on public.data_requests to service_role;

create or replace function public.cancel_data_request(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.data_requests set status = 'cancelled', resolved_at = now()
  where id = p_id and user_id = auth.uid() and status = 'open';
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.cancel_data_request(uuid) from public, anon;
grant execute on function public.cancel_data_request(uuid) to authenticated;

-- RATE LIMITS (keys are stored as hashes by the app)
create table public.rate_limits (
  key text primary key,
  hits int not null,
  window_start timestamptz not null
);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;

create or replace function public.check_rate_limit(p_key text, p_max int, p_window int)
returns table(allowed boolean, retry_after int)
language plpgsql security definer set search_path = public as $$
declare r public.rate_limits;
begin
  insert into public.rate_limits as t (key, hits, window_start) values (p_key, 1, now())
  on conflict (key) do update set
    hits = case when t.window_start < now() - make_interval(secs => p_window) then 1 else t.hits + 1 end,
    window_start = case when t.window_start < now() - make_interval(secs => p_window) then now() else t.window_start end
  returning t.* into r;
  allowed := r.hits <= p_max;
  retry_after := greatest(1, ceil(extract(epoch from (r.window_start + make_interval(secs => p_window) - now()))))::int;
  return next;
end $$;
revoke all on function public.check_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, int, int) to service_role;

-- Keep payment records when an account is deleted, but unlink them from the person
alter table public.payments alter column user_id drop not null;
alter table public.payments drop constraint if exists payments_user_id_fkey;
alter table public.payments add constraint payments_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

-- Cleanup of operational data (retention periods are placeholders for legal review)
create or replace function public.purge_operational_data(p_error_days int default 90, p_webhook_days int default 90)
returns table(errors_deleted bigint, webhooks_deleted bigint, limits_deleted bigint)
language plpgsql security definer set search_path = public as $$
declare a bigint; b bigint; c bigint;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  delete from public.error_logs where resolved and created_at < now() - make_interval(days => p_error_days);
  get diagnostics a = row_count;
  delete from public.webhook_events where created_at < now() - make_interval(days => p_webhook_days);
  get diagnostics b = row_count;
  delete from public.rate_limits where window_start < now() - interval '1 day';
  get diagnostics c = row_count;
  return query select a, b, c;
end $$;
revoke all on function public.purge_operational_data(int, int) from public, anon;
grant execute on function public.purge_operational_data(int, int) to authenticated;

-- ===== 0012_video_interview.sql =====
-- Private bucket for interview recordings (25 MB per file)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('interview-videos', 'interview-videos', false, 26214400, array['video/webm','video/mp4','audio/webm','audio/mp4'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "videos_select_own" on storage.objects;
drop policy if exists "videos_insert_own" on storage.objects;
drop policy if exists "videos_delete_own" on storage.objects;
create policy "videos_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'interview-videos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "videos_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'interview-videos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "videos_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'interview-videos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Recording consent is recorded like the other consents
alter table public.consents drop constraint if exists consents_purpose_check;
alter table public.consents add constraint consents_purpose_check check (purpose in ('terms','privacy','recording'));

create table public.video_answers (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  question text check (char_length(question) <= 1500),
  storage_path text,
  mime_type text,
  duration_seconds int not null check (duration_seconds between 1 and 600),
  size_bytes bigint check (size_bytes >= 0),
  language text check (language is null or char_length(language) <= 10),
  transcript text check (transcript is null or char_length(transcript) between 1 and 3000),
  transcript_edited boolean not null default false,
  feedback text check (char_length(feedback) <= 600),
  message_id uuid references public.interview_messages(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','submitted')),
  created_at timestamptz not null default now()
);
create index video_answers_idea_idx on public.video_answers(idea_id, created_at);
create index video_answers_user_idx on public.video_answers(user_id, status);
alter table public.video_answers enable row level security;
create policy "video_answers_owner_all" on public.video_answers for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
grant select, insert, update, delete on public.video_answers to authenticated;
grant all on public.video_answers to service_role;

alter table public.interviews add column if not exists review jsonb;
alter table public.interviews add column if not exists review_at timestamptz;

-- ===== 0013_outreach.sql =====
create table public.outreach_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  funding_source_id uuid references public.funding_sources(id) on delete set null,
  organization text not null check (char_length(organization) between 1 and 150),
  contact_name text check (char_length(contact_name) <= 100),
  role text check (char_length(role) <= 100),
  investor_type text not null default 'other' check (investor_type in ('angel','vc','incubator','accelerator','corporate_program','family_office','other')),
  focus_notes text check (char_length(focus_notes) <= 1000),
  website_url text,
  source_url text not null,
  email text check (char_length(email) <= 200),
  linkedin_url text,
  status text not null default 'new' check (status in ('new','drafted','contacted','replied','meeting','declined','no_response','do_not_contact')),
  do_not_contact boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index outreach_contacts_idea_idx on public.outreach_contacts(idea_id, created_at desc);
create unique index outreach_contacts_email_uq on public.outreach_contacts(idea_id, email) where email is not null;
create unique index outreach_contacts_source_uq on public.outreach_contacts(idea_id, funding_source_id) where funding_source_id is not null;
create trigger outreach_contacts_updated before update on public.outreach_contacts for each row execute function public.set_updated_at();

create table public.outreach_messages (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.outreach_contacts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  channel text not null check (channel in ('email','linkedin_note','linkedin_message')),
  subject text check (char_length(subject) <= 200),
  body text not null check (char_length(body) between 1 and 2000),
  status text not null default 'draft' check (status in ('draft','sending','sent','manual_sent')),
  provider_id text,
  error text check (char_length(error) <= 300),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index outreach_messages_contact_idx on public.outreach_messages(contact_id, created_at);
create index outreach_messages_user_sent_idx on public.outreach_messages(user_id, status, sent_at desc);
create trigger outreach_messages_updated before update on public.outreach_messages for each row execute function public.set_updated_at();

create table public.outreach_events (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.outreach_contacts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('drafted','sent','manual_sent','reply','note')),
  channel text,
  outcome text,
  content text check (char_length(content) <= 2000),
  created_at timestamptz not null default now()
);
create index outreach_events_contact_idx on public.outreach_events(contact_id, created_at desc);

-- Opt-out list shared by all users. Stores only a hash of the address. Server (service key) access only.
create table public.outreach_suppressions (
  email_hash text primary key,
  created_at timestamptz not null default now()
);

alter table public.outreach_contacts enable row level security;
alter table public.outreach_messages enable row level security;
alter table public.outreach_events enable row level security;
alter table public.outreach_suppressions enable row level security;

create policy "oc_owner_all" on public.outreach_contacts for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
create policy "om_owner_all" on public.outreach_messages for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.outreach_contacts c where c.id = contact_id and c.user_id = auth.uid()));
create policy "oe_owner_all" on public.outreach_events for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.outreach_contacts c where c.id = contact_id and c.user_id = auth.uid()));

grant select, insert, update, delete on public.outreach_contacts, public.outreach_messages, public.outreach_events to authenticated;
grant all on public.outreach_contacts, public.outreach_messages, public.outreach_events, public.outreach_suppressions to service_role;

update public.plans set features = array_append(features, 'outreach') where code = 'professional' and not ('outreach' = any(features));
update public.plans set feature_list = array_append(feature_list, 'Investor outreach drafting and tracking')
  where code = 'professional' and not ('Investor outreach drafting and tracking' = any(feature_list));

-- ===== 0014_outreach_agent.sql =====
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

-- ===== 0015_isolation.sql =====
-- Admins no longer read users' private business content directly.
drop policy if exists "ideas_admin_select" on public.business_ideas;
drop policy if exists "analyses_admin_select" on public.business_analyses;
drop policy if exists "competitors_admin_select" on public.competitors;
drop policy if exists "financial_admin_select" on public.financial_models;
drop policy if exists "tasks_admin_select" on public.startup_tasks;
drop policy if exists "plans_admin_select" on public.business_plans;
drop policy if exists "decks_admin_select" on public.pitch_decks;
drop policy if exists "brand_admin_select" on public.brand_assets;
drop policy if exists "docs_admin_select" on public.generated_documents;

-- The admin overview needs only a number, not the rows.
create or replace function public.admin_idea_count() returns bigint
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return (select count(*) from public.business_ideas);
end $$;
revoke all on function public.admin_idea_count() from public, anon;
grant execute on function public.admin_idea_count() to authenticated;

create index if not exists business_ideas_user_status_idx on public.business_ideas(user_id, status);
create index if not exists audit_logs_created_idx on public.audit_logs(created_at desc);

-- ===== 0016_service_role_grants.sql =====
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- ===== 0017_interview_rooms.sql =====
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
