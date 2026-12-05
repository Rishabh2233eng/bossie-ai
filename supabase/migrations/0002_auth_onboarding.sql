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
