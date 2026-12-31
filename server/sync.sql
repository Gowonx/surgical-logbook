-- Private accounts and sync. Run after schema.sql.
-- A logbook is a numbered list of changes. Each device remembers the last number it has seen and asks for what came after it.
-- A change names the version it was made from. If the server has a newer one, the change is refused and the device merges the two.
-- Whatever is replaced or deleted is kept for 90 days in record_history.
-- After restoring the database from a backup, run: update app.logbooks set epoch = gen_random_uuid(); so that every device compares everything afresh.
create table app.logbooks (
  user_id uuid primary key references auth.users on delete cascade,
  epoch uuid not null default gen_random_uuid(),
  rev bigint not null default 0,
  created_at timestamptz not null default now()
);
create table app.records (
  user_id uuid not null references app.logbooks on delete cascade,
  kind text not null check (kind in ('case', 'doc')),
  key text not null check (key ~ '^[\w-]{1,64}$'),
  rev bigint not null,
  data jsonb,                                  -- null once the case has been deleted
  edited bigint not null default 0,            -- when it was changed on the device, in milliseconds
  saved_at timestamptz not null default now(),
  primary key (user_id, kind, key)
);
create unique index on app.records (user_id, rev);
create table app.record_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references app.logbooks on delete cascade,
  kind text not null, key text not null, rev bigint not null, data jsonb not null,
  edited bigint not null, saved_at timestamptz not null, replaced_at timestamptz not null default now()
);
create index on app.record_history (user_id, kind, key, rev desc);
create index on app.record_history (user_id, replaced_at);
alter table app.logbooks enable row level security;
alter table app.records enable row level security;
alter table app.record_history enable row level security;

create function app.signed_in() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('Sign in first.'); end if;
  -- A sign-in outlives a deleted account by up to an hour.
  if not exists (select 1 from auth.users u where u.id = auth.uid()) then raise exception 'This account no longer exists.' using errcode = '28000'; end if;
  return auth.uid(); end $$;

-- What the account holds, so that the app can ask before two logbooks are put together.
create function public.my_logbook() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.signed_in(); begin
  return jsonb_build_object('user', me, 'exists', exists (select 1 from app.logbooks b where b.user_id = me),
    'cases', (select count(*) from app.records r where r.user_id = me and r.kind = 'case' and r.data is not null),
    'name', (select r.data->'v'->>'name' from app.records r where r.user_id = me and r.kind = 'doc' and r.key = 'me'));
end $$;

create function public.sync_pull(after bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := app.signed_in(); b app.logbooks; list jsonb; upto bigint; begin
  insert into app.logbooks (user_id) values (me) on conflict do nothing;
  select * into b from app.logbooks x where x.user_id = me;
  select coalesce(jsonb_agg(jsonb_build_object('kind', q.kind, 'key', q.key, 'rev', q.rev, 'data', q.data, 'edited', q.edited) order by q.rev), '[]'), max(q.rev) into list, upto
    from (select * from app.records r where r.user_id = me and r.rev > after order by r.rev limit 200) q;
  return jsonb_build_object('epoch', b.epoch, 'rev', b.rev, 'rows', list,
    'more', exists (select 1 from app.records r where r.user_id = me and r.rev > coalesce(upto, after)));
end $$;

-- changes: [{ kind, key, base, data, edited }]. Answers one line for each: { rev } when saved, { now } with the newer version, or { err }.
create function public.sync_push(epoch uuid, changes jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := app.signed_in(); b app.logbooks; c jsonb; cur app.records; d jsonb; k text; id text; n bigint; total int; done jsonb := '[]'; begin
  if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) > 200 then perform app.fail('Too many changes at once.'); end if;
  -- One device at a time, so the numbers stay in order.
  select * into b from app.logbooks x where x.user_id = me for update;
  if b.user_id is null or b.epoch is distinct from sync_push.epoch then return jsonb_build_object('stale', true); end if;
  n := b.rev;
  select count(*) into total from app.records r where r.user_id = me;
  for c in select * from jsonb_array_elements(changes) loop
    k := c->>'kind'; id := c->>'key'; d := nullif(c->'data', 'null'::jsonb);
    if k is null or k not in ('case', 'doc') or id is null or id !~ '^[\w-]{1,64}$' or (d is not null and jsonb_typeof(d) <> 'object') or (k = 'doc' and d is null) or length(d::text) > (case k when 'case' then 60000 else 300000 end) then
      done := done || jsonb_build_object('err', 'refused'); continue; end if;
    select * into cur from app.records r where r.user_id = me and r.kind = k and r.key = id;
    if cur.key is null then
      if d is null then done := done || jsonb_build_object('rev', 0); continue; end if;
      if total >= 20000 then done := done || jsonb_build_object('err', 'full'); continue; end if;
      n := n + 1; total := total + 1;
      insert into app.records (user_id, kind, key, rev, data, edited) values (me, k, id, n, d, coalesce((c->>'edited')::bigint, 0));
    elsif cur.data is not distinct from d then -- the same change arriving twice, for example after a lost answer
      done := done || jsonb_build_object('rev', cur.rev); continue;
    elsif cur.rev is distinct from (c->>'base')::bigint then
      done := done || jsonb_build_object('now', jsonb_build_object('kind', k, 'key', id, 'rev', cur.rev, 'data', cur.data, 'edited', cur.edited)); continue;
    else
      n := n + 1;
      if cur.data is not null then insert into app.record_history (user_id, kind, key, rev, data, edited, saved_at) values (me, k, id, cur.rev, cur.data, cur.edited, cur.saved_at); end if;
      update app.records r set rev = n, data = d, edited = coalesce((c->>'edited')::bigint, 0), saved_at = now() where r.user_id = me and r.kind = k and r.key = id;
    end if;
    done := done || jsonb_build_object('rev', n);
  end loop;
  update app.logbooks x set rev = n where x.user_id = me;
  delete from app.record_history h where h.user_id = me and h.replaced_at < now() - interval '90 days';
  return jsonb_build_object('done', done);
end $$;

create function public.deleted_cases() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := app.signed_in(); begin
  return (select coalesce(jsonb_agg(jsonb_build_object('at', q.saved_at, 'data', q.data) order by q.saved_at desc), '[]') from (
    select r.saved_at, h.data from app.records r cross join lateral (select x.data from app.record_history x where x.user_id = me and x.kind = 'case' and x.key = r.key order by x.rev desc limit 1) h
    where r.user_id = me and r.kind = 'case' and r.data is null and r.saved_at > now() - interval '90 days' order by r.saved_at desc limit 200) q);
end $$;

-- Removes the account with everything in it. Sign-offs that an institution holds stay with the institution.
create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := app.signed_in(); begin
  if exists (select 1 from app.people p where p.user_id = me and p.coordinator and p.removed_at is null) then perform app.fail('You coordinate an institution. Hand that over before you delete this account.'); end if;
  delete from auth.users u where u.id = me;
end $$;

-- Marks a new account as a private logbook. Only the server's own "signup" function may call it. The daily limit keeps strangers from filling the test server.
create function public.open_logbook(account uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from app.logbooks b where b.created_at > now() - interval '1 day') >= 100 then return false; end if;
  insert into app.logbooks (user_id) values (account) on conflict do nothing;
  return true;
end $$;

-- "join" deletes an account that this function calls spare. An account with a logbook in it is never spare.
create or replace function public.spare_account(email text) returns uuid language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u where lower(u.email) = lower(trim(spare_account.email)) and not exists (select 1 from app.people p where p.user_id = u.id and p.removed_at is null) and not exists (select 1 from app.logbooks b where b.user_id = u.id) $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where (p.pronamespace = 'app'::regnamespace and p.proname = 'signed_in') or (p.pronamespace = 'public'::regnamespace and p.proname in
    ('my_logbook', 'sync_pull', 'sync_push', 'deleted_cases', 'delete_account', 'open_logbook', 'spare_account')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if f::text like 'app.%' then continue; end if;
    execute format('grant execute on function %s to %s', f, case when f::text ~ '^(public\.)?(open_logbook|spare_account)\(' then 'service_role' else 'authenticated' end);
  end loop;
end $$;
