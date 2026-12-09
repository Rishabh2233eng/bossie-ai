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
