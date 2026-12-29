-- Day planner: one row per saved list or day. Safe to run again.
-- Paste this into the Supabase SQL editor once, or run `supabase db push`.

create sequence if not exists public.docs_rev;

create table if not exists public.docs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[a-z0-9-]{1,40}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 1000000),
  rev bigint not null default 0,          -- goes up with every change, so a device can ask for "everything after this"
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists docs_user_rev on public.docs (user_id, rev);

-- Each account can only reach its own rows. Visitors who are not signed in can reach nothing.
alter table public.docs enable row level security;
drop policy if exists "own rows: read" on public.docs;
drop policy if exists "own rows: add" on public.docs;
drop policy if exists "own rows: change" on public.docs;
create policy "own rows: read" on public.docs for select to authenticated using ((select auth.uid()) = user_id);
create policy "own rows: add" on public.docs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own rows: change" on public.docs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.docs from anon, authenticated;
revoke all on sequence public.docs_rev from anon, authenticated;
grant select, insert, update on public.docs to authenticated;
grant usage on sequence public.docs_rev to authenticated;

-- The server gives out the change numbers, never the browser.
create or replace function public.docs_stamp() returns trigger language plpgsql set search_path = '' as $$
begin
  new.rev := nextval('public.docs_rev');
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists docs_stamp on public.docs;
create trigger docs_stamp before insert or update on public.docs for each row execute function public.docs_stamp();

-- Saves a batch. A row that another device changed in the meantime is left alone and not returned,
-- so the browser knows to fetch it, combine the two and try again.
create or replace function public.save_docs(changes jsonb) returns table (id text, rev bigint)
language plpgsql security invoker set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  c record;
  got bigint;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  -- one save at a time per account, so change numbers never appear out of order
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  for c in select x.id, x.data, coalesce(x.rev, 0) as rev from jsonb_to_recordset(changes) as x (id text, data jsonb, rev bigint) loop
    got := null;
    update public.docs d set data = c.data where d.user_id = me and d.id = c.id and d.rev = c.rev returning d.rev into got;
    if got is null then
      insert into public.docs as d (user_id, id, data) values (me, c.id, c.data) on conflict do nothing returning d.rev into got;
    end if;
    if got is not null then id := c.id; rev := got; return next; end if;
  end loop;
end $$;
revoke all on function public.save_docs(jsonb) from public, anon;
grant execute on function public.save_docs(jsonb) to authenticated;
