-- Student profiles. Safe to run more than once.
-- The database fills `full_name` and `avatar_url` from the sign-in provider. The app writes only the
-- custom columns, so a later Google login never overwrites what the student chose.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  custom_name text check (char_length(custom_name) <= 60),
  custom_avatar text check (char_length(custom_avatar) <= 200000),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));

drop policy if exists "edit own profile" on public.profiles;
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (custom_name, custom_avatar) on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;

-- Runs when an account is created and whenever the provider refreshes its details.
create or replace function public.sync_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles as p (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), nullif(new.raw_user_meta_data ->> 'name', '')),
    coalesce(nullif(new.raw_user_meta_data ->> 'avatar_url', ''), nullif(new.raw_user_meta_data ->> 'picture', ''))
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, p.full_name),
    avatar_url = coalesce(excluded.avatar_url, p.avatar_url),
    updated_at = now();
  return new;
end $$;

revoke execute on function public.sync_profile() from public, anon, authenticated;

drop trigger if exists on_auth_user_profile on auth.users;
create trigger on_auth_user_profile after insert or update of email, raw_user_meta_data on auth.users
  for each row execute function public.sync_profile();

-- Accounts that signed in before this table existed.
insert into public.profiles (id, email, full_name, avatar_url)
select
  id,
  email,
  coalesce(nullif(raw_user_meta_data ->> 'full_name', ''), nullif(raw_user_meta_data ->> 'name', '')),
  coalesce(nullif(raw_user_meta_data ->> 'avatar_url', ''), nullif(raw_user_meta_data ->> 'picture', ''))
from auth.users
on conflict (id) do update set
  full_name = coalesce(public.profiles.full_name, excluded.full_name),
  avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url);

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles') then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;
