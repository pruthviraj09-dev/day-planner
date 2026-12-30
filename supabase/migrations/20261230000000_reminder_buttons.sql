-- Buttons on phone reminders. Run this after 20261229000001_reminders.sql. Running it twice is fine.
-- Every reminder gets a long random number. Whoever has that number, so only the phone that got the reminder, can answer it.
alter table public.reminders add column if not exists token uuid not null default gen_random_uuid();
alter table public.reminders add column if not exists act text check (act in ('done', 'skip', 'none'));
create unique index if not exists reminders_token on public.reminders (token);

-- An answer from the lock screen. "later" comes again in 10 minutes; the others wait here until the planner opens, because only the planner knows the plan.
create or replace function public.reminder_act(p_token uuid, p_act text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare r public.reminders;
begin
  if p_act is null or p_act not in ('done', 'skip', 'none', 'later') then return false; end if;
  select * into r from public.reminders x where x.token = p_token and x.sent_at is not null and x.sent_at > now() - interval '2 days';
  if not found then return false; end if;
  if p_act = 'later' then
    insert into public.reminders (user_id, id, at, title, body, url)
      values (r.user_id, case when r.id like 'z:%' then r.id else left('z:' || r.id, 80) end, now() + interval '10 minutes', r.title, r.body, r.url)
      on conflict (user_id, id) do update set at = excluded.at, sent_at = null;
  else
    update public.reminders x set act = p_act where x.token = p_token;
  end if;
  return true;
end $$;

-- The planner picks the answers up, and says when they are in.
create or replace function public.reminder_acts() returns table (id text, act text)
language sql stable security invoker set search_path = '' as $$
  select r.id, r.act from public.reminders r where r.user_id = (select auth.uid()) and r.act is not null order by r.sent_at $$;
create or replace function public.reminder_acts_done(ids text[]) returns void
language sql security invoker set search_path = '' as $$
  update public.reminders r set act = null where r.user_id = (select auth.uid()) and r.id = any (ids) $$;
revoke all on function public.reminder_act(uuid, text), public.reminder_acts(), public.reminder_acts_done(text[]) from public, anon, authenticated;
grant execute on function public.reminder_act(uuid, text) to anon, authenticated;
grant execute on function public.reminder_acts(), public.reminder_acts_done(text[]) to authenticated;

-- As before, but a reminder that was asked to come again ("z:") is not swept away by the next save.
create or replace function public.save_reminders(list jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare me uuid := auth.uid(); n integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if jsonb_array_length(list) > 200 then raise exception 'too many reminders' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 1));
  delete from public.reminders r where r.user_id = me and r.sent_at is null and r.id <> 'test' and r.id not like 'z:%' and r.at > now();
  insert into public.reminders (user_id, id, at, title, body, url)
    select me, x.id, x.at, x.title, coalesce(x.body, ''), coalesce(x.url, '/') from jsonb_to_recordset(list) as x (id text, at timestamptz, title text, body text, url text)
    where x.at > now() and x.at < now() + interval '9 days'
    on conflict (user_id, id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- As before, but the number goes along, and answers that were not picked up yet are kept for two weeks.
create or replace function planner.send_due() returns integer
language plpgsql set search_path = '' as $$
declare site text; key text; batch record; load text; stamp text; n integer := 0;
begin
  -- devices that the push services say are gone, as reported in the answers of the last minutes
  delete from public.push_subs s using net._http_response r
    where r.created > now() - interval '10 minutes' and r.status_code = 200
      and case when r.content like '{"planner_gone":%' then (r.content::jsonb -> 'planner_gone') ? s.id::text else false end;
  delete from public.reminders where at < now() - interval '2 days' and (act is null or at < now() - interval '14 days');
  delete from public.push_subs where seen_at < now() - interval '90 days';
  select decrypted_secret into site from vault.decrypted_secrets where name = 'planner_url';
  select decrypted_secret into key from vault.decrypted_secrets where name = 'planner_secret';
  if site is null or key is null then return 0; end if;
  for batch in
    with due as (
      update public.reminders set sent_at = now() where sent_at is null and at <= now() and at > now() - interval '15 minutes' returning *
    ), jobs as (
      select row_number() over (order by d.at) as i, jsonb_build_object('id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'tag', d.id, 'title', d.title, 'body', d.body, 'url', d.url, 'token', d.token) as j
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
