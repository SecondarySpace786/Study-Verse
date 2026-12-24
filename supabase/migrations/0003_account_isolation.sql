-- Uploads name the account they belong to. Safe to run more than once.
-- If the signed-in account changed while a device was uploading, Row Level Security now rejects the rows
-- instead of saving them under the wrong student.
create or replace function public.push_records(rows jsonb) returns void language sql security invoker set search_path = '' as $$
  insert into public.records as r (user_id, tbl, id, data, updated_at, deleted)
  select coalesce(x.user_id, auth.uid()), x.tbl, x.id, x.data, x.updated_at, x.deleted
  from jsonb_to_recordset(rows) as x(user_id uuid, tbl text, id text, data jsonb, updated_at bigint, deleted boolean)
  on conflict (user_id, tbl, id) do update
    set data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted
    where excluded.updated_at >= r.updated_at;
$$;

revoke execute on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;
