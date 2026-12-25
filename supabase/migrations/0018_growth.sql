alter table public.profiles add column if not exists email_reminders boolean not null default true;
grant update (email_reminders) on public.profiles to authenticated;

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('task_reminder','outreach_followup')),
  day date not null,
  created_at timestamptz not null default now(),
  unique (user_id, kind, day)
);
alter table public.notification_log enable row level security;
revoke all on public.notification_log from anon, authenticated;
grant all on public.notification_log to service_role;

create table public.compliance_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 150),
  description text check (char_length(description) <= 1500),
  authority text check (char_length(authority) <= 150),
  applies_to text check (char_length(applies_to) <= 300),
  source_url text,
  sort_order int not null default 100,
  status text not null default 'draft' check (status in ('draft','verified','archived')),
  last_verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'verified' or (source_url is not null and description is not null and last_verified_at is not null))
);
create trigger compliance_items_updated before update on public.compliance_items for each row execute function public.set_updated_at();
alter table public.compliance_items enable row level security;
create policy "ci_select" on public.compliance_items for select using (status = 'verified' or public.is_admin());
create policy "ci_admin_insert" on public.compliance_items for insert with check (public.is_admin());
create policy "ci_admin_update" on public.compliance_items for update using (public.is_admin()) with check (public.is_admin());
create policy "ci_admin_delete" on public.compliance_items for delete using (public.is_admin());
grant select, insert, update, delete on public.compliance_items to authenticated;
grant all on public.compliance_items to service_role;

create table public.compliance_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  item_id uuid not null references public.compliance_items(id) on delete cascade,
  done_at timestamptz not null default now(),
  unique (idea_id, item_id)
);
alter table public.compliance_progress enable row level security;
create policy "cp_owner_all" on public.compliance_progress for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
grant select, insert, update, delete on public.compliance_progress to authenticated;
grant all on public.compliance_progress to service_role;

update public.plans set features = array_append(features, 'copilot') where code in ('starter','professional') and not ('copilot' = any(features));
update public.plans set feature_list = array_append(feature_list, 'Founder copilot chat') where code in ('starter','professional') and not ('Founder copilot chat' = any(feature_list));
