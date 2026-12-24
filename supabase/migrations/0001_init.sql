-- StudyVerse cloud setup. Safe to run more than once.
-- One row per study record: `tbl` names the app table and `data` holds the record.
create sequence if not exists public.records_seq;

create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tbl text not null,
  id text not null,
  data jsonb,
  updated_at bigint not null,
  deleted boolean not null default false,
  seq bigint not null default nextval('public.records_seq'),
  primary key (user_id, tbl, id)
);

alter table public.records drop constraint if exists records_tbl_check;
alter table public.records add constraint records_tbl_check check (tbl in (
  'subjects','books','chapters','questions','notes','attachments','annotations','bookmarks','cards',
  'tests','sessions','tasks','exams','kit','files','papers','verses','surahs','prefs','chats'));

create index if not exists records_user_seq on public.records (user_id, seq);

-- Row Level Security: each account reaches only its own rows.
alter table public.records enable row level security;

drop policy if exists "own records" on public.records;
create policy "own records" on public.records for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.records from anon;
grant select, insert, update, delete on public.records to authenticated;
grant select, insert, update, delete on public.records to service_role;
grant usage on sequence public.records_seq to authenticated, service_role;

-- Every accepted write gets a new sequence number, which devices use as their pull cursor.
create or replace function public.bump_seq() returns trigger language plpgsql set search_path = '' as $$
begin
  new.seq := nextval('public.records_seq');
  return new;
end $$;

drop trigger if exists records_bump_seq on public.records;
create trigger records_bump_seq before update on public.records
  for each row execute function public.bump_seq();

-- Keeps the newest version, so a device that was offline cannot overwrite later work.
create or replace function public.push_records(rows jsonb) returns void language sql security invoker set search_path = '' as $$
  insert into public.records as r (tbl, id, data, updated_at, deleted)
  select x.tbl, x.id, x.data, x.updated_at, x.deleted
  from jsonb_to_recordset(rows) as x(tbl text, id text, data jsonb, updated_at bigint, deleted boolean)
  on conflict (user_id, tbl, id) do update
    set data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted
    where excluded.updated_at >= r.updated_at;
$$;

revoke execute on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;

-- Realtime: devices are told as soon as a record changes.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'records') then
    alter publication supabase_realtime add table public.records;
  end if;
end $$;

-- Storage: private files per user, and read-only textbooks for signed-in students.
insert into storage.buckets (id, name, public) values ('user-files', 'user-files', false), ('textbooks', 'textbooks', false)
on conflict (id) do update set public = false;

drop policy if exists "own files" on storage.objects;
create policy "own files" on storage.objects for all to authenticated
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'user-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "read textbooks" on storage.objects;
create policy "read textbooks" on storage.objects for select to authenticated
  using (bucket_id = 'textbooks');
