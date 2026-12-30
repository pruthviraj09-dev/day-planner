-- Apply after reminder_buttons.sql. Per-device delivery leases, retries and a longer scheduling horizon.
create table if not exists planner.deliveries (
  id uuid primary key default gen_random_uuid(),
  token uuid not null references public.reminders(token) on delete cascade on update cascade,
  device uuid not null references public.push_subs(id) on delete cascade,
  attempts integer not null default 0,
  retry_at timestamptz not null default now(),
  delivered_at timestamptz,
  unique (token, device)
);
revoke all on planner.deliveries from public, anon, authenticated;
create index if not exists deliveries_retry on planner.deliveries(retry_at) where delivered_at is null;

create or replace function public.save_reminders(list jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare me uuid := auth.uid(); n integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if jsonb_typeof(list) <> 'array' or jsonb_array_length(list) > 4000 then raise exception 'too many reminders' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 1));
  -- Only replace jobs not yet due; never delete a delivery in flight or an explicit snooze.
  delete from public.reminders r where r.user_id = me and r.sent_at is null and r.id <> 'test' and r.id not like 'z:%' and r.at > now();
  insert into public.reminders (user_id, id, at, title, body, url)
    select me, x.id, x.at, x.title, coalesce(x.body, ''), coalesce(x.url, '/') from jsonb_to_recordset(list) as x (id text, at timestamptz, title text, body text, url text)
    where x.at > now() and x.at < now() + interval '32 days'
    on conflict (user_id, id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.test_reminder() returns void
language plpgsql security invoker set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from public.reminders where user_id = me and id = 'test';
  insert into public.reminders (user_id, id, at, title, body) values (me, 'test', now(), 'It works! 🎉', 'This is how I will remind you, even when the planner is closed.');
end $$;

-- A phone can answer immediately after a successful push, before the next cron tick processes its acknowledgement.
create or replace function public.reminder_act(p_token uuid, p_act text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare r public.reminders;
begin
  if p_act is null or p_act not in ('done', 'skip', 'none', 'later') then return false; end if;
  select * into r from public.reminders x where x.token = p_token and x.at <= now() and x.at > now() - interval '2 days'
    and (x.sent_at is not null or exists(select 1 from planner.deliveries d where d.token = x.token and d.attempts > 0)) for update;
  if not found then return false; end if;
  if p_act = 'later' then
    -- A separate token for every snooze avoids reusing an already acknowledged delivery.
    if r.id like 'z:%' then delete from public.reminders where user_id = r.user_id and id = r.id; end if;
    insert into public.reminders (user_id, id, at, title, body, url)
      values (r.user_id, case when r.id like 'z:%' then r.id else left('z:' || r.id, 80) end, now() + interval '10 minutes', r.title, r.body, r.url)
      on conflict (user_id, id) do nothing;
  else
    update public.reminders x set act = p_act where x.token = p_token and x.act is null;
  end if;
  return true;
end $$;

create or replace function planner.send_due() returns integer
language plpgsql set search_path = '' as $$
declare site text; secret text; batch record; load text; stamp text; n integer := 0;
begin
  -- Acknowledgements refer to stable delivery IDs, not the account or reminder alone.
  update planner.deliveries d set delivered_at = now()
    where d.delivered_at is null and exists (select 1 from net._http_response r where r.created > now() - interval '20 minutes' and r.status_code = 200
      and case when r.content like '{"planner_gone":%' then coalesce((r.content::jsonb -> 'planner_delivered') ? d.id::text, false) else false end);
  update public.push_subs s set seen_at = now() where exists(select 1 from planner.deliveries d where d.device = s.id and d.delivered_at > now() - interval '2 minutes');
  update public.reminders r set sent_at = now() where r.sent_at is null and exists(select 1 from planner.deliveries d where d.token = r.token and d.delivered_at is not null);
  delete from public.push_subs s using net._http_response r where r.created > now() - interval '20 minutes' and r.status_code = 200
    and case when r.content like '{"planner_gone":%' then (r.content::jsonb -> 'planner_gone') ? s.id::text else false end;
  delete from public.reminders where at < now() - interval '2 days' and (act is null or at < now() - interval '14 days');
  delete from public.push_subs where seen_at < now() - interval '90 days';
  select decrypted_secret into site from vault.decrypted_secrets where name = 'planner_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'planner_secret';
  if site is null or secret is null then return 0; end if;
  insert into planner.deliveries(token, device)
    select r.token, s.id from public.reminders r join public.push_subs s on s.user_id = r.user_id
    where r.sent_at is null and r.at <= now() and r.at > now() - interval '15 minutes'
    on conflict (token, device) do nothing;
  for batch in
    with due as (
      select d.id from planner.deliveries d join public.reminders r on r.token = d.token
      where d.delivered_at is null and d.attempts < 4 and d.retry_at <= now() and r.at > now() - interval '15 minutes'
      order by d.retry_at limit 500 for update of d skip locked
    ), claimed as (
      update planner.deliveries d set attempts = d.attempts + 1, retry_at = now() + interval '2 minutes'
      from due where due.id = d.id returning d.*
    ), jobs as (
      select row_number() over(order by r.at, d.id) as i,
        jsonb_build_object('id', s.id, 'delivery', d.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'tag', r.id, 'title', r.title, 'body', r.body, 'url', r.url, 'token', r.token) as j
      from claimed d join public.reminders r on r.token = d.token join public.push_subs s on s.id = d.device
    ) select jsonb_agg(j) as list from jobs group by (i - 1) / 50
  loop
    load := batch.list::text; stamp := extract(epoch from now())::bigint::text;
    perform net.http_post(url := rtrim(site, '/') || '/api/remind', body := jsonb_build_object('at', stamp, 'load', load, 'sign', encode(extensions.hmac(convert_to(stamp || '.' || load, 'utf8'), convert_to(secret, 'utf8'), 'sha256'), 'hex')), timeout_milliseconds := 20000);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function planner.send_due() from public, anon, authenticated;

-- Refresh the next 30 days every day on the server, even if no browser opens.
-- Only the documents used by the scheduling engine travel in the signed, internal request.
create table if not exists planner.refills (
  user_id uuid primary key references auth.users(id) on delete cascade,
  zone text not null,
  next_at timestamptz not null default now(),
  request_id bigint,
  requested_at timestamptz,
  revision bigint
);
revoke all on planner.refills from public, anon, authenticated;
create or replace function public.save_reminder_zone(zone text) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists(select 1 from pg_timezone_names z where z.name = zone) then raise exception 'invalid timezone' using errcode = '22023'; end if;
  if not exists(select 1 from public.push_subs s where s.user_id = me) then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 1));
  insert into planner.refills as f (user_id, zone, next_at) values (me, zone, now() + interval '1 day')
    on conflict (user_id) do update set zone = excluded.zone, next_at = excluded.next_at, request_id = null, requested_at = null, revision = null;
end $$;
revoke all on function public.save_reminder_zone(text) from public, anon;
grant execute on function public.save_reminder_zone(text) to authenticated;

create or replace function planner.refill_due() returns integer
language plpgsql set search_path = '' as $$
declare f record; reply jsonb; site text; secret text; load text; stamp text; request bigint; rev bigint; n integer := 0;
begin
  select decrypted_secret into site from vault.decrypted_secrets where name = 'planner_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'planner_secret';
  if site is null or secret is null then return 0; end if;
  -- Take the same account lock as the foreground queue writer before applying a response.
  for f in select x.* from planner.refills x where x.request_id is not null loop
    if not pg_try_advisory_xact_lock(hashtextextended(f.user_id::text, 0)) or not pg_try_advisory_xact_lock(hashtextextended(f.user_id::text, 1)) then continue; end if;
    if not exists(select 1 from planner.refills x where x.user_id = f.user_id and x.request_id = f.request_id) then continue; end if;
    reply := null;
    select case when r.status_code = 200 and r.content like '{"planner_refill":%' then r.content::jsonb else null end into reply
      from net._http_response r where r.id = f.request_id;
    if reply is null and f.requested_at > now() - interval '5 minutes' then continue; end if;
    select coalesce(max(d.rev),0) into rev from public.docs d where d.user_id = f.user_id;
    if reply is not null and rev = f.revision and jsonb_typeof(reply->'planner_refill') = 'array' and jsonb_array_length(reply->'planner_refill') <= 4000 then
      delete from public.reminders r where r.user_id = f.user_id and r.sent_at is null and r.id <> 'test' and r.id not like 'z:%' and r.at > now();
      insert into public.reminders (user_id, id, at, title, body, url)
        select f.user_id, x.id, x.at, x.title, coalesce(x.body,''), coalesce(x.url,'/') from jsonb_to_recordset(reply->'planner_refill') as x(id text, at timestamptz, title text, body text, url text)
        where x.at > now() and x.at < now() + interval '32 days' on conflict (user_id,id) do nothing;
      update planner.refills x set request_id = null, next_at = now() + interval '1 day' where x.user_id = f.user_id;
    else
      update planner.refills x set request_id = null, next_at = now() + interval '15 minutes' where x.user_id = f.user_id;
    end if;
  end loop;
  for f in select x.* from planner.refills x where x.request_id is null and x.next_at <= now()
      and exists(select 1 from public.push_subs s where s.user_id = x.user_id) order by x.next_at limit 10 loop
    if not pg_try_advisory_xact_lock(hashtextextended(f.user_id::text, 0)) or not pg_try_advisory_xact_lock(hashtextextended(f.user_id::text, 1)) then continue; end if;
    if not exists(select 1 from planner.refills x where x.user_id = f.user_id and x.request_id is null and x.next_at <= now()) then continue; end if;
    select coalesce(max(d.rev),0) into rev from public.docs d where d.user_id = f.user_id;
    select jsonb_build_array(jsonb_build_object('zone', f.zone, 'docs', coalesce(jsonb_object_agg(d.id,d.data), '{}'::jsonb)))::text into load
      from public.docs d where d.user_id = f.user_id and (d.id in ('plan','prefs','habits','hol','leave','repeat','goals','bills','spent','budget','buy','piggy','letters','shelf','invest','payday')
        or d.id like 'd-%' and substring(d.id from 3) between ((now() at time zone f.zone)::date - 32)::text and ((now() at time zone f.zone)::date + 32)::text);
    if octet_length(load) > 1900000 then update planner.refills x set next_at = now() + interval '1 day' where x.user_id = f.user_id; continue; end if;
    stamp := extract(epoch from now())::bigint::text;
    request := net.http_post(url := rtrim(site,'/') || '/api/refill', body := jsonb_build_object('at',stamp,'load',load,'sign',encode(extensions.hmac(convert_to(stamp || '.' || load,'utf8'),convert_to(secret,'utf8'),'sha256'),'hex')), timeout_milliseconds := 25000);
    update planner.refills x set request_id = request, requested_at = now(), revision = rev where x.user_id = f.user_id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function planner.refill_due() from public, anon, authenticated;
select cron.schedule('planner-refill', '*/5 * * * *', 'select planner.refill_due()');
