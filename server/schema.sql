-- Institutions, their people, and verified sign-off.
-- Tables live in a schema the API cannot reach. Everything goes through the functions at the end, which check who is asking.
create schema if not exists app;
revoke all on schema app from public, anon, authenticated;

create table app.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 120),
  short text not null unique check (short ~ '^[A-Z0-9]{2,8}$'),
  scale text not null default 'level' check (scale in ('level', 'ten')),
  next_no int not null default 1,
  created_at timestamptz not null default now()
);
create table app.rotations (
  id uuid primary key default gen_random_uuid(),
  institution uuid not null references app.institutions on delete cascade,
  name text not null check (length(name) between 2 and 80)
);
create unique index on app.rotations (institution, lower(name));
create table app.people (
  id uuid primary key default gen_random_uuid(),
  institution uuid not null references app.institutions on delete cascade,
  name text not null check (length(name) between 2 and 80),
  grade text not null check (grade in ('student', 'intern', 'resident', 'specialist', 'consultant')),
  coordinator boolean not null default false,
  sup_no text unique,                          -- the supervisor's identifier, such as MOI-S003. Never reused.
  code text unique, code_until timestamptz,    -- a personal joining code, good for one use
  user_id uuid references auth.users on delete set null,
  joined_at timestamptz, removed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index on app.people (institution, user_id) where removed_at is null;
create index on app.people (user_id);
-- Who may sign for which rotation, who approved it, and until when. Rows are ended, never deleted.
create table app.approvals (
  id bigint generated always as identity primary key,
  person uuid not null references app.people on delete cascade,
  rotation uuid not null references app.rotations on delete cascade,
  approved_by uuid not null references app.people, approved_at timestamptz not null default now(),
  ended_by uuid references app.people, ended_at timestamptz
);
create unique index on app.approvals (person, rotation) where ended_at is null;
create index on app.approvals (rotation);
create table app.submissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                   -- in the QR code
  trainee uuid not null references app.people on delete cascade,
  rotation uuid not null references app.rotations,
  case_key text not null check (case_key ~ '^[\w-]{1,64}$'),
  data jsonb not null,
  state text not null default 'open' check (state in ('open', 'waiting', 'approved', 'returned', 'withdrawn', 'replaced')),
  created_at timestamptz not null default now(),
  supervisor uuid references app.people, claimed_at timestamptz,
  scale text, grade text, comment text not null default '', decided_at timestamptz,
  receipt text unique                          -- printed in the PDF, so anyone can check the sign-off
);
create index on app.submissions (trainee, case_key);
create index on app.submissions (supervisor, state);
create index on app.submissions (rotation);
alter table app.institutions enable row level security;
alter table app.rotations enable row level security;
alter table app.people enable row level security;
alter table app.approvals enable row level security;
alter table app.submissions enable row level security;

/* ---------- helpers, not reachable from outside ---------- */
create function app.fail(msg text) returns void language plpgsql set search_path = '' as $$ begin raise exception '%', msg using errcode = 'P0001'; end $$;
create function app.new_code() returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(b, i) % 32 + 1, 1), '') from (select extensions.gen_random_bytes(10) b) r, generate_series(0, 9) i $$;
create function app.rank(grade text) returns int language sql immutable set search_path = '' as $$
  select array_position(array['student', 'intern', 'resident', 'specialist', 'consultant'], grade) $$;
create function app.tidy(code text) returns text language sql immutable set search_path = '' as $$ select upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g')) $$;
-- The person's own membership. Every signed-in call starts here.
create function app.mine(p uuid) returns app.people language plpgsql stable set search_path = '' as $$
declare r app.people; begin
  select * into r from app.people where id = p and user_id = auth.uid() and removed_at is null;
  if r.id is null then perform app.fail('You are not a member of this institution.'); end if;
  return r; end $$;
create function app.coordinates(p uuid) returns app.people language plpgsql stable set search_path = '' as $$
declare r app.people := app.mine(p); begin
  if not r.coordinator then perform app.fail('Only the program coordinator can do this.'); end if;
  return r; end $$;

/* ---------- joining ---------- */
create function public.check_code(code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('institution', i.name, 'name', p.name, 'grade', p.grade, 'supervisor', p.sup_no is not null, 'coordinator', p.coordinator)
  from app.people p join app.institutions i on i.id = p.institution
  where p.code = app.tidy(check_code.code) and p.code_until > now() and p.removed_at is null and p.user_id is null $$;
-- Only the server's own "join" function may call this one.
create function public.attach_user(code text, account uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from app.people a join app.people b on a.institution = b.institution where a.user_id = account and a.removed_at is null and b.code = app.tidy(attach_user.code)) then
    perform app.fail('This account already belongs to that institution.'); end if;
  update app.people p set user_id = account, joined_at = now(), code = null, code_until = null
    where p.code = app.tidy(attach_user.code) and p.code_until > now() and p.removed_at is null and p.user_id is null;
  if not found then perform app.fail('That code is not valid. It may have been used already.'); end if;
  return true;
end $$;
-- An account that belongs to nobody, left behind when a coordinator gave its owner a new code. "join" clears it, so the same email can be used again.
create function public.spare_account(email text) returns uuid language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u where lower(u.email) = lower(trim(spare_account.email)) and not exists (select 1 from app.people p where p.user_id = u.id and p.removed_at is null) $$;
create function public.redeem(code text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('Sign in first.'); end if;
  return public.attach_user(redeem.code, auth.uid());
end $$;
create function public.my_places() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('person', p.id, 'name', p.name, 'grade', p.grade, 'coordinator', p.coordinator, 'no', p.sup_no,
    'institution', i.name, 'short', i.short, 'scale', i.scale,
    'rotations', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name) order by r.name), '[]') from app.rotations r where r.institution = i.id),
    'signs', (select coalesce(jsonb_agg(a.rotation), '[]') from app.approvals a where a.person = p.id and a.ended_at is null)) order by p.joined_at), '[]')
  from app.people p join app.institutions i on i.id = p.institution where p.user_id = auth.uid() and p.removed_at is null $$;

/* ---------- the trainee ---------- */
create function public.submit_case(person uuid, rotation uuid, case_key text, data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t app.people := app.mine(person); d jsonb; s app.submissions; begin
  if not exists (select 1 from app.rotations r where r.id = submit_case.rotation and r.institution = t.institution) then perform app.fail('Choose a rotation of your institution.'); end if;
  -- Only what a supervisor needs to see. Private notes and anything unknown are dropped.
  select jsonb_object_agg(k, left(v, 200)) into d from jsonb_each_text(data) e(k, v)
    where k in ('kind', 'date', 'proc', 'group', 'list', 'size', 'role', 'dx', 'ind', 'urgency', 'age', 'sex', 'setting', 'hospital', 'rotation', 'sup') and v is not null;
  if d is null or coalesce(d->>'kind', '') not in ('procedure', 'clerked') or coalesce(d->>'date', '') !~ '^\d{4}-\d\d-\d\d$' or coalesce(d->>'dx', '') = '' then perform app.fail('This case is not complete.'); end if;
  if (select count(*) from app.submissions x where x.trainee = t.id and x.created_at > now() - interval '1 day') >= 200 then perform app.fail('Too many cases sent today. Try again tomorrow.'); end if;
  update app.submissions x set state = 'withdrawn' where x.trainee = t.id and x.case_key = submit_case.case_key and x.state in ('open', 'waiting', 'returned');
  insert into app.submissions (code, trainee, rotation, case_key, data) values (app.new_code(), t.id, submit_case.rotation, submit_case.case_key, d) returning * into s;
  return jsonb_build_object('id', s.id, 'code', s.code);
end $$;
create function public.withdraw_case(id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update app.submissions s set state = 'withdrawn' from app.people p where s.id = withdraw_case.id and p.id = s.trainee and p.user_id = auth.uid() and s.state in ('open', 'waiting');
end $$;
create function public.my_submissions(person uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t app.people := app.mine(person); begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'key', s.case_key, 'code', s.code, 'state', s.state, 'by', b.name, 'no', b.sup_no, 'scale', s.scale, 'grade', s.grade, 'comment', s.comment, 'at', s.decided_at, 'receipt', s.receipt, 'place', i.name) order by s.created_at), '[]')
    from app.submissions s join app.institutions i on i.id = t.institution left join app.people b on b.id = s.supervisor where s.trainee = t.id and s.state in ('open', 'waiting', 'approved', 'returned'));
end $$;

/* ---------- the supervisor ---------- */
create function app.shown(s app.submissions) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'state', s.state, 'data', s.data, 'trainee', t.name, 'traineeGrade', t.grade, 'rotation', r.name, 'claimed', s.claimed_at, 'grade', s.grade, 'scale', s.scale, 'comment', s.comment, 'at', s.decided_at)
  from app.people t, app.rotations r where t.id = s.trainee and r.id = s.rotation $$;
create function public.claim_case(code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s app.submissions; t app.people; me app.people; begin
  if auth.uid() is null then perform app.fail('Sign in first.'); end if;
  select * into s from app.submissions x where x.code = app.tidy(claim_case.code) for update;
  if s.id is null or s.state in ('withdrawn', 'replaced') or (s.state = 'open' and s.created_at < now() - interval '7 days') then perform app.fail('This code is no longer valid. Ask for a new one.'); end if;
  select * into t from app.people p where p.id = s.trainee;
  if t.user_id = auth.uid() then perform app.fail('You cannot sign off your own case.'); end if;
  select * into me from app.people p where p.institution = t.institution and p.user_id = auth.uid() and p.removed_at is null;
  if me.id is null then perform app.fail('This case belongs to an institution you are not a member of.'); end if;
  if s.supervisor = me.id then return app.shown(s) || jsonb_build_object('person', me.id); end if;
  if s.state <> 'open' then perform app.fail('Another supervisor already has this case.'); end if;
  if not exists (select 1 from app.approvals a where a.person = me.id and a.rotation = s.rotation and a.ended_at is null) then perform app.fail('Your coordinator has not approved you as a supervisor for this rotation.'); end if;
  if app.rank(me.grade) < 3 or app.rank(me.grade) <= app.rank(t.grade) then perform app.fail('A case has to be signed off by someone more senior than the trainee.'); end if;
  update app.submissions x set state = 'waiting', supervisor = me.id, claimed_at = now() where x.id = s.id returning * into s;
  return app.shown(s) || jsonb_build_object('person', me.id);
end $$;
create function public.inbox(person uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me app.people := app.mine(person); begin
  return jsonb_build_object(
    'waiting', (select coalesce(jsonb_agg(app.shown(s) order by s.claimed_at), '[]') from app.submissions s where s.supervisor = me.id and s.state = 'waiting'),
    'done', (select coalesce(jsonb_agg(app.shown(s) order by s.decided_at desc), '[]') from (select * from app.submissions x where x.supervisor = me.id and x.state in ('approved', 'returned') order by x.decided_at desc limit 20) s));
end $$;
create function public.decide_case(id uuid, approve boolean, grade text, comment text) returns void language plpgsql security definer set search_path = '' as $$
declare s app.submissions; me app.people; sc text; c text := left(trim(coalesce(decide_case.comment, '')), 1000); begin
  select * into s from app.submissions x where x.id = decide_case.id for update;
  select * into me from app.people p where p.id = s.supervisor and p.user_id = auth.uid() and p.removed_at is null;
  if s.id is null or me.id is null then perform app.fail('This case is not waiting for you.'); end if;
  if s.state <> 'waiting' then perform app.fail('This case is no longer waiting. The trainee may have changed it.'); end if;
  if not exists (select 1 from app.approvals a where a.person = me.id and a.rotation = s.rotation and a.ended_at is null) then perform app.fail('You are no longer approved as a supervisor for this rotation.'); end if;
  if approve is not true then
    if c = '' then perform app.fail('Write what needs to be corrected.'); end if;
    update app.submissions x set state = 'returned', comment = c, decided_at = now() where x.id = s.id; return;
  end if;
  select i.scale into sc from app.institutions i where i.id = me.institution;
  if grade is null or not (case sc when 'level' then grade in ('below', 'meets', 'above') else grade ~ '^(\d|10)$' end) then perform app.fail('Choose a grade.'); end if;
  update app.submissions x set state = 'replaced' where x.trainee = s.trainee and x.case_key = s.case_key and x.state = 'approved';
  update app.submissions x set state = 'approved', scale = sc, grade = decide_case.grade, comment = c, decided_at = now(), receipt = app.new_code() where x.id = s.id;
end $$;
-- Anyone holding a printed code can check it. Says nothing about the patient and does not show the grade.
create function public.verify_receipt(code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('valid', s.state = 'approved', 'trainee', t.name, 'case', coalesce(nullif(s.data->>'proc', ''), 'Clerkship'), 'role', s.data->>'role', 'date', s.data->>'date', 'supervisor', b.name, 'no', b.sup_no, 'institution', i.name, 'rotation', r.name, 'at', s.decided_at)
  from app.submissions s join app.people t on t.id = s.trainee join app.people b on b.id = s.supervisor join app.institutions i on i.id = t.institution join app.rotations r on r.id = s.rotation
  where s.receipt = app.tidy(verify_receipt.code) $$;

/* ---------- the coordinator ---------- */
create function public.institution_page(person uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me app.people := app.coordinates(person); begin
  return (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'grade', p.grade, 'coordinator', p.coordinator, 'no', p.sup_no, 'joined', p.joined_at, 'code', case when p.code_until > now() then p.code end,
    'signs', (select coalesce(jsonb_agg(a.rotation), '[]') from app.approvals a where a.person = p.id and a.ended_at is null),
    'signed', (select count(*) from app.submissions s where s.supervisor = p.id and s.state = 'approved'),
    'waitingFor', (select count(*) from app.submissions s where s.supervisor = p.id and s.state = 'waiting'),
    'approved', (select coalesce(jsonb_agg(jsonb_build_object('kind', s.data->>'kind', 'proc', s.data->>'proc', 'role', s.data->>'role', 'date', s.data->>'date', 'scale', s.scale, 'grade', s.grade, 'by', b.name, 'rotation', r.name) order by s.data->>'date' desc), '[]') from app.submissions s join app.people b on b.id = s.supervisor join app.rotations r on r.id = s.rotation where s.trainee = p.id and s.state = 'approved'),
    'waiting', (select count(*) from app.submissions s where s.trainee = p.id and s.state = 'waiting'),
    'returned', (select count(*) from app.submissions s where s.trainee = p.id and s.state = 'returned')) order by app.rank(p.grade) desc, p.name)
    from app.people p where p.institution = me.institution and p.removed_at is null);
end $$;
create function public.add_person(person uuid, name text, grade text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me app.people := app.coordinates(person); n app.people; begin
  if length(trim(coalesce(name, ''))) not between 2 and 80 then perform app.fail('Enter a name.'); end if;
  if app.rank(grade) is null then perform app.fail('Choose a level.'); end if;
  insert into app.people (institution, name, grade, code, code_until) values (me.institution, trim(add_person.name), add_person.grade, app.new_code(), now() + interval '30 days') returning * into n;
  return jsonb_build_object('id', n.id, 'code', n.code);
end $$;
-- A fresh code also disconnects the old account, for someone who lost access.
create function public.new_join_code(person uuid, who uuid) returns text language plpgsql security definer set search_path = '' as $$
declare me app.people := app.coordinates(person); c text; begin
  if who = me.id then perform app.fail('You cannot do this to yourself.'); end if;
  update app.people p set code = app.new_code(), code_until = now() + interval '30 days', user_id = null, joined_at = null where p.id = who and p.institution = me.institution and p.removed_at is null returning p.code into c;
  if c is null then perform app.fail('That person is not in your institution.'); end if;
  return c;
end $$;
create function public.set_supervisor(person uuid, who uuid, rotations uuid[]) returns void language plpgsql security definer set search_path = '' as $$
declare me app.people := app.coordinates(person); p app.people; n int; begin
  select * into p from app.people x where x.id = who and x.institution = me.institution and x.removed_at is null for update;
  if p.id is null then perform app.fail('That person is not in your institution.'); end if;
  rotations := coalesce(rotations, '{}');
  if cardinality(rotations) > 0 and app.rank(p.grade) < 3 then perform app.fail('Students and interns cannot be supervisors.'); end if;
  if exists (select 1 from unnest(rotations) u where not exists (select 1 from app.rotations r where r.id = u and r.institution = me.institution)) then perform app.fail('Choose rotations of your institution.'); end if;
  update app.approvals a set ended_at = now(), ended_by = me.id where a.person = p.id and a.ended_at is null and not (a.rotation = any (rotations));
  insert into app.approvals (person, rotation, approved_by) select p.id, u, me.id from (select distinct unnest(rotations) u) q on conflict do nothing;
  if cardinality(rotations) > 0 and p.sup_no is null then
    update app.institutions i set next_no = i.next_no + 1 where i.id = me.institution returning i.next_no - 1 into n;
    update app.people x set sup_no = (select i.short from app.institutions i where i.id = me.institution) || '-S' || lpad(n::text, 3, '0') where x.id = p.id;
  end if;
end $$;
create function public.remove_person(person uuid, who uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me app.people := app.coordinates(person); begin
  if who = me.id then perform app.fail('You cannot remove yourself.'); end if;
  update app.people p set removed_at = now(), code = null, code_until = null where p.id = who and p.institution = me.institution and p.removed_at is null;
  if not found then perform app.fail('That person is not in your institution.'); end if;
  update app.approvals a set ended_at = now(), ended_by = me.id where a.person = who and a.ended_at is null;
end $$;
create function public.set_scale(person uuid, scale text) returns void language plpgsql security definer set search_path = '' as $$
declare me app.people := app.coordinates(person); begin
  update app.institutions i set scale = set_scale.scale where i.id = me.institution;
end $$;
create function public.add_rotation(person uuid, name text) returns void language plpgsql security definer set search_path = '' as $$
declare me app.people := app.coordinates(person); begin
  if length(trim(coalesce(name, ''))) not between 2 and 80 then perform app.fail('Enter the rotation.'); end if;
  insert into app.rotations (institution, name) values (me.institution, trim(add_rotation.name)) on conflict do nothing;
end $$;

/* ---------- who may call what ---------- */
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace in ('app'::regnamespace) or (p.pronamespace = 'public'::regnamespace and p.proname in
    ('check_code','attach_user','spare_account','redeem','my_places','submit_case','withdraw_case','my_submissions','claim_case','inbox','decide_case','verify_receipt','institution_page','add_person','new_join_code','set_supervisor','remove_person','set_scale','add_rotation')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if f::text like 'app.%' then continue; end if;
    if f::text ~ '^(public\.)?(attach_user|spare_account)\(' then execute format('grant execute on function %s to service_role', f); continue; end if;
    execute format('grant execute on function %s to authenticated', f);
    if f::text ~ '^(public\.)?(check_code|verify_receipt)\(' then execute format('grant execute on function %s to anon', f); end if;
  end loop;
end $$;
