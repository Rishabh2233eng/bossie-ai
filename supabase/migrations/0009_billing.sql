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
