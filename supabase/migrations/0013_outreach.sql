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
