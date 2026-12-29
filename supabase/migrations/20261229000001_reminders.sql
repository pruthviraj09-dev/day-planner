-- Phone reminders. Safe to run again. Run this after 20261229000000_planner.sql.
-- The planner writes down what to remind you of. Every minute the database looks for what is due and
-- hands it to your site (/api/remind), which sends it to your devices.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.reminders (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 80),
  at timestamptz not null,
  title text not null check (length(title) between 1 and 120),
  body text not null default '' check (length(body) <= 400),
  url text not null default '/' check (url ~ '^/[a-z]*$'),
  sent_at timestamptz,
  primary key (user_id, id)
);
create index if not exists reminders_due on public.reminders (at) where sent_at is null;

create table if not exists public.push_subs (
  id uuid not null default gen_random_uuid() unique,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  seen_at timestamptz not null default now(),
  primary key (user_id, endpoint)
);

-- Each account can only reach its own rows. Visitors who are not signed in can reach nothing.
alter table public.reminders enable row level security;
alter table public.push_subs enable row level security;
drop policy if exists "own reminders" on public.reminders;
drop policy if exists "own devices" on public.push_subs;
create policy "own reminders" on public.reminders to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own devices" on public.push_subs to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.reminders, public.push_subs from anon, authenticated;
grant select, insert, update, delete on public.reminders, public.push_subs to authenticated;

-- Replaces everything still to come. What was already sent stays noted for two days, so it is never sent twice.
create or replace function public.save_reminders(list jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare me uuid := auth.uid(); n integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if jsonb_array_length(list) > 200 then raise exception 'too many reminders' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 1));
  delete from public.reminders r where r.user_id = me and r.sent_at is null and r.id <> 'test' and r.at > now();
  insert into public.reminders (user_id, id, at, title, body, url)
    select me, x.id, x.at, x.title, coalesce(x.body, ''), coalesce(x.url, '/') from jsonb_to_recordset(list) as x (id text, at timestamptz, title text, body text, url text)
    where x.at > now() and x.at < now() + interval '9 days'
    on conflict (user_id, id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- This device wants reminders. An account keeps its ten newest devices.
create or replace function public.save_push(endpoint text, p256dh text, auth_key text) returns void
language plpgsql security invoker set search_path = '' as $$
#variable_conflict use_variable
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.push_subs as s (user_id, endpoint, p256dh, auth) values (me, endpoint, p256dh, auth_key)
    on conflict on constraint push_subs_pkey do update set p256dh = excluded.p256dh, auth = excluded.auth, seen_at = now();
  delete from public.push_subs s where s.user_id = me and s.id not in (select t.id from public.push_subs t where t.user_id = me order by t.seen_at desc limit 10);
end $$;
create or replace function public.drop_push(endpoint text) returns void
language sql security invoker set search_path = '' as $$ delete from public.push_subs s where s.user_id = (select auth.uid()) and s.endpoint = $1 $$;
create or replace function public.test_reminder() returns void
language plpgsql security invoker set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.reminders (user_id, id, at, title, body) values (me, 'test', now(), 'It works! 🎉', 'This is how I will remind you, even when the planner is closed.')
    on conflict (user_id, id) do update set at = now(), sent_at = null, title = excluded.title, body = excluded.body;
end $$;
revoke all on function public.save_reminders(jsonb), public.save_push(text, text, text), public.drop_push(text), public.test_reminder() from public, anon;
grant execute on function public.save_reminders(jsonb), public.save_push(text, text, text), public.drop_push(text), public.test_reminder() to authenticated;

-- The part that runs every minute. It lives in a schema the website cannot reach.
create schema if not exists planner;
revoke all on schema planner from public, anon, authenticated;
create or replace function planner.send_due() returns integer
language plpgsql set search_path = '' as $$
declare site text; key text; batch record; load text; stamp text; n integer := 0;
begin
  -- devices that the push services say are gone, as reported in the answers of the last minutes
  delete from public.push_subs s using net._http_response r
    where r.created > now() - interval '10 minutes' and r.status_code = 200
      and case when r.content like '{"planner_gone":%' then (r.content::jsonb -> 'planner_gone') ? s.id::text else false end;
  delete from public.reminders where at < now() - interval '2 days';
  delete from public.push_subs where seen_at < now() - interval '90 days';
  select decrypted_secret into site from vault.decrypted_secrets where name = 'planner_url';
  select decrypted_secret into key from vault.decrypted_secrets where name = 'planner_secret';
  if site is null or key is null then return 0; end if;
  for batch in
    with due as (
      update public.reminders set sent_at = now() where sent_at is null and at <= now() and at > now() - interval '15 minutes' returning *
    ), jobs as (
      select row_number() over (order by d.at) as i, jsonb_build_object('id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'tag', d.id, 'title', d.title, 'body', d.body, 'url', d.url) as j
      from due d join public.push_subs s on s.user_id = d.user_id
    ) select jsonb_agg(j) as list from jobs group by (i - 1) / 50
  loop
    -- signed, not sent along: pg_net keeps requests in a table for a moment, and the secret should not be in it
    load := batch.list::text; stamp := extract(epoch from now())::bigint::text;
    perform net.http_post(url := rtrim(site, '/') || '/api/remind', body := jsonb_build_object('at', stamp, 'load', load, 'sign', encode(extensions.hmac(convert_to(stamp || '.' || load, 'utf8'), convert_to(key, 'utf8'), 'sha256'), 'hex')), timeout_milliseconds := 20000);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function planner.send_due() from public, anon, authenticated;
select cron.schedule('planner-reminders', '* * * * *', 'select planner.send_due()');
-- Every run is noted in a log that nothing clears by itself. Keep a week of it, or it would slowly fill the free 500 MB.
select cron.schedule('planner-log-cleanup', '17 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
