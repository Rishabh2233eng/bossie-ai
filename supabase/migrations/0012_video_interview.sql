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
