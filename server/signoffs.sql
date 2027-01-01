-- Second step, after schema.sql: a supervisor's signature that is kept, many cases signed off at once with one evaluation,
-- and a logbook format set by the institution. Safe to run on a server that already has sign-offs.
alter table app.people add column ink text;                 -- the supervisor's signature, as pen strokes. Given once, from their own account.
alter table app.institutions add column format jsonb;       -- what a case asks for here. Empty means the app's own sample standard.
alter table app.submissions add column bundle text,         -- the code of a QR that covers several cases
  add column ink text,                                      -- the signature as it was when the case was signed off
  add column round uuid;                                    -- cases signed off together, with one evaluation
create index on app.submissions (bundle);
create index on app.submissions (supervisor, decided_at desc);

/* ---------- helpers ---------- */
create function app.may_sign(s uuid, t app.people, r uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from app.people p join app.approvals a on a.person = p.id and a.rotation = r and a.ended_at is null
    where p.id = s and p.institution = t.institution and p.removed_at is null and p.user_id is distinct from t.user_id and app.rank(p.grade) >= 3 and app.rank(p.grade) > app.rank(t.grade)) $$;
-- Only what a supervisor needs to see. Private notes and anything unknown are dropped. "own" holds the institution's own fields as [name, answer].
create function app.case_data(data jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare d jsonb; o jsonb; begin
  select jsonb_object_agg(k, left(v, 200)) into d from jsonb_each_text(data) e(k, v)
    where k in ('kind', 'date', 'proc', 'group', 'list', 'size', 'role', 'dx', 'ind', 'urgency', 'age', 'sex', 'setting', 'hospital', 'rotation', 'sup', 'approach', 'parts', 'mins', 'loss', 'comp') and coalesce(v, '') <> '';
  if d is null or coalesce(d->>'kind', '') not in ('procedure', 'clerked') or coalesce(d->>'date', '') !~ '^\d{4}-\d\d-\d\d$' or coalesce(d->>'dx', '') = '' then perform app.fail('This case is not complete.'); end if;
  if jsonb_typeof(data->'own') = 'array' then
    select jsonb_agg(jsonb_build_array(left(x->>0, 40), left(x->>1, 300)) order by n) into o from jsonb_array_elements(data->'own') with ordinality e(x, n)
      where n <= 60 and jsonb_typeof(x) = 'array' and coalesce(x->>0, '') <> '' and coalesce(x->>1, '') <> '';
    if o is not null then d := d || jsonb_build_object('own', o); end if;
  end if;
  return d;
end $$;
create or replace function app.shown(s app.submissions) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'state', s.state, 'data', s.data, 'trainee', t.name, 'traineeId', t.id, 'traineeGrade', t.grade, 'rotation', r.name, 'claimed', s.claimed_at, 'grade', s.grade, 'scale', s.scale, 'comment', s.comment, 'at', s.decided_at, 'receipt', s.receipt, 'round', coalesce(s.round, s.id))
  from app.people t, app.rotations r where t.id = s.trainee and r.id = s.rotation $$;

/* ---------- everyone ---------- */
-- Now also: your own signature, the institution's format, and who can sign for you.
create or replace function public.my_places() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('person', p.id, 'name', p.name, 'grade', p.grade, 'coordinator', p.coordinator, 'no', p.sup_no, 'ink', p.ink,
    'institution', i.name, 'short', i.short, 'scale', i.scale, 'format', i.format,
    'rotations', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name) order by r.name), '[]') from app.rotations r where r.institution = i.id),
    'signs', (select coalesce(jsonb_agg(a.rotation), '[]') from app.approvals a where a.person = p.id and a.ended_at is null),
    'supervisors', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'grade', s.grade, 'signs', (select jsonb_agg(a.rotation) from app.approvals a where a.person = s.id and a.ended_at is null)) order by s.name), '[]')
      from app.people s where s.institution = i.id and s.removed_at is null and s.user_id is not null and s.id <> p.id and app.rank(s.grade) >= 3 and app.rank(s.grade) > app.rank(p.grade) and exists (select 1 from app.approvals a where a.person = s.id and a.ended_at is null))
    ) order by p.joined_at), '[]')
  from app.people p join app.institutions i on i.id = p.institution where p.user_id = auth.uid() and p.removed_at is null $$;

/* ---------- the trainee: one case or many, to be scanned or sent to a supervisor ---------- */
create function public.submit_cases(person uuid, rotation uuid, cases jsonb, supervisor uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t app.people := app.mine(person); b text := app.new_code(); c jsonb; d jsonb; k text; n app.submissions; ans jsonb := '[]'; begin
  if not exists (select 1 from app.rotations r where r.id = submit_cases.rotation and r.institution = t.institution) then perform app.fail('Choose a rotation of your institution.'); end if;
  if jsonb_typeof(cases) is distinct from 'array' or jsonb_array_length(cases) not between 1 and 100 then perform app.fail('Send from 1 to 100 cases at a time.'); end if;
  if supervisor is not null and not app.may_sign(submit_cases.supervisor, t, submit_cases.rotation) then perform app.fail('That supervisor cannot sign for this rotation. Choose another one.'); end if;
  if (select count(*) from app.submissions x where x.trainee = t.id and x.created_at > now() - interval '1 day') + jsonb_array_length(cases) > 500 then perform app.fail('Too many cases sent today. Try again tomorrow.'); end if;
  for c in select x from jsonb_array_elements(cases) e(x) loop
    k := c->>'key'; if k is null or k !~ '^[\w-]{1,64}$' then perform app.fail('This case is not complete.'); end if;
    d := app.case_data(c->'data');
    update app.submissions x set state = 'withdrawn' where x.trainee = t.id and x.case_key = k and x.state in ('open', 'waiting', 'returned');
    insert into app.submissions (code, trainee, rotation, case_key, data, bundle, state, supervisor, claimed_at)
      values (app.new_code(), t.id, submit_cases.rotation, k, d, b, case when submit_cases.supervisor is null then 'open' else 'waiting' end, submit_cases.supervisor, case when submit_cases.supervisor is null then null else now() end) returning * into n;
    ans := ans || jsonb_build_object('key', k, 'id', n.id);
  end loop;
  return jsonb_build_object('code', b, 'cases', ans, 'by', (select p.name from app.people p where p.id = submit_cases.supervisor));
end $$;
create function public.withdraw_cases(ids uuid[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  update app.submissions s set state = 'withdrawn' from app.people p where s.id = any (ids) and p.id = s.trainee and p.user_id = auth.uid() and s.state in ('open', 'waiting');
end $$;
create or replace function public.my_submissions(person uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t app.people := app.mine(person); begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'key', s.case_key, 'code', coalesce(s.bundle, s.code), 'state', s.state, 'by', b.name, 'no', b.sup_no, 'scale', s.scale, 'grade', s.grade, 'comment', s.comment, 'at', s.decided_at, 'receipt', s.receipt, 'place', i.name, 'round', coalesce(s.round, s.id), 'inkId', md5(s.ink)) order by s.created_at), '[]')
    from app.submissions s join app.institutions i on i.id = t.institution left join app.people b on b.id = s.supervisor where s.trainee = t.id and s.state in ('open', 'waiting', 'approved', 'returned'));
end $$;
-- The signatures on this trainee's own sign-offs, each sent once.
create function public.my_inks(person uuid, ids text[]) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t app.people := app.mine(person); begin
  return (select coalesce(jsonb_object_agg(md5(q.ink), q.ink), '{}') from (select distinct s.ink from app.submissions s where s.trainee = t.id and s.state = 'approved' and s.ink is not null and md5(s.ink) = any (ids)) q);
end $$;

/* ---------- the supervisor ---------- */
create function public.set_signature(person uuid, ink text) returns void language plpgsql security definer set search_path = '' as $$
declare me app.people := app.mine(person); begin
  if app.rank(me.grade) < 3 then perform app.fail('Only supervisors keep a signature here.'); end if;
  if ink is null or length(ink) not between 40 and 40000 or ink !~ '^M[ML0-9 ]+$' then perform app.fail('Sign in the box first.'); end if;
  update app.people p set ink = set_signature.ink where p.id = me.id;
end $$;
-- Takes every case behind a QR code: one case, or a bundle the trainee ticked.
create function public.claim_cases(code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c text := app.tidy(claim_cases.code); s app.submissions; t app.people; me app.people; begin
  if auth.uid() is null then perform app.fail('Sign in first.'); end if;
  select * into s from app.submissions x where (x.code = c or x.bundle = c) and x.state not in ('withdrawn', 'replaced') and not (x.state = 'open' and x.created_at < now() - interval '7 days') order by (x.state = 'open') desc, x.created_at limit 1;
  if s.id is null then perform app.fail('This code is no longer valid. Ask for a new one.'); end if;
  select * into t from app.people p where p.id = s.trainee;
  if t.user_id = auth.uid() then perform app.fail('You cannot sign off your own case.'); end if;
  select * into me from app.people p where p.institution = t.institution and p.user_id = auth.uid() and p.removed_at is null;
  if me.id is null then perform app.fail('This case belongs to an institution you are not a member of.'); end if;
  if s.state = 'open' then
    if not exists (select 1 from app.approvals a where a.person = me.id and a.rotation = s.rotation and a.ended_at is null) then perform app.fail('Your coordinator has not approved you as a supervisor for this rotation.'); end if;
    if not app.may_sign(me.id, t, s.rotation) then perform app.fail('A case has to be signed off by someone more senior than the trainee.'); end if;
    update app.submissions x set state = 'waiting', supervisor = me.id, claimed_at = now() where (x.code = c or x.bundle = c) and x.state = 'open' and x.created_at >= now() - interval '7 days';
  end if;
  if not exists (select 1 from app.submissions x where (x.code = c or x.bundle = c) and x.supervisor = me.id and x.state not in ('withdrawn', 'replaced')) then perform app.fail('Another supervisor already has this case.'); end if;
  return jsonb_build_object('person', me.id, 'cases', (select jsonb_agg(app.shown(x) order by x.data->>'date', x.created_at) from app.submissions x where (x.code = c or x.bundle = c) and x.supervisor = me.id and x.state not in ('withdrawn', 'replaced')));
end $$;
create function app.decide_one(id uuid, approve boolean, grade text, comment text, together uuid) returns void language plpgsql set search_path = '' as $$
declare s app.submissions; me app.people; sc text; c text := left(trim(coalesce(decide_one.comment, '')), 1000); begin
  select * into s from app.submissions x where x.id = decide_one.id for update;
  select * into me from app.people p where p.id = s.supervisor and p.user_id = auth.uid() and p.removed_at is null;
  if s.id is null or me.id is null then perform app.fail('This case is not waiting for you.'); end if;
  if s.state <> 'waiting' then perform app.fail('This case is no longer waiting. The trainee may have changed it.'); end if;
  if not exists (select 1 from app.approvals a where a.person = me.id and a.rotation = s.rotation and a.ended_at is null) then perform app.fail('You are no longer approved as a supervisor for this rotation.'); end if;
  if approve is not true then
    if c = '' then perform app.fail('Write what needs to be corrected.'); end if;
    update app.submissions x set state = 'returned', comment = c, decided_at = now(), round = together where x.id = s.id; return;
  end if;
  select i.scale into sc from app.institutions i where i.id = me.institution;
  if grade is null or not (case sc when 'level' then grade in ('below', 'meets', 'above') else grade ~ '^(\d|10)$' end) then perform app.fail('Choose a grade.'); end if;
  if me.ink is null then perform app.fail('Add your signature first. You only do this once.'); end if;
  update app.submissions x set state = 'replaced' where x.trainee = s.trainee and x.case_key = s.case_key and x.state = 'approved';
  update app.submissions x set state = 'approved', scale = sc, grade = decide_one.grade, comment = c, decided_at = now(), receipt = app.new_code(), ink = me.ink, round = together where x.id = s.id;
end $$;
-- One evaluation for all the cases that were ticked. A case its trainee has taken back meanwhile is passed over and counted.
create function public.decide_cases(ids uuid[], approve boolean, grade text, comment text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare i uuid; r uuid := gen_random_uuid(); done int := 0; gone int := 0; begin
  if coalesce(cardinality(ids), 0) not between 1 and 200 then perform app.fail('Tick from 1 to 200 cases.'); end if;
  for i in select distinct u from unnest(ids) u order by u loop
    if exists (select 1 from app.submissions s join app.people p on p.id = s.supervisor where s.id = i and p.user_id = auth.uid() and s.state <> 'waiting') then gone := gone + 1; continue; end if;
    perform app.decide_one(i, approve, grade, comment, r); done := done + 1;
  end loop;
  if done = 0 then perform app.fail('These cases are no longer waiting. The trainee may have changed them.'); end if;
  return jsonb_build_object('done', done, 'gone', gone, 'round', r);
end $$;
create or replace function public.decide_case(id uuid, approve boolean, grade text, comment text) returns void language plpgsql security definer set search_path = '' as $$
begin perform app.decide_one(id, approve, grade, comment, gen_random_uuid()); end $$;
-- What is waiting, and the last evaluations given: one line for each trainee in each round.
create or replace function public.inbox(person uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me app.people := app.mine(person); begin
  return jsonb_build_object(
    'waiting', (select coalesce(jsonb_agg(app.shown(s) order by s.claimed_at, s.data->>'date'), '[]') from app.submissions s where s.supervisor = me.id and s.state = 'waiting'),
    'done', (select coalesce(jsonb_agg(jsonb_build_object('round', q.round, 'trainee', t.name, 'traineeId', t.id, 'n', q.n, 'first', q.first, 'state', q.state, 'grade', q.grade, 'scale', q.scale, 'comment', q.comment, 'at', q.at) order by q.at desc), '[]')
      from (select coalesce(s.round, s.id) round, s.trainee, s.state, min(s.grade) grade, min(s.scale) scale, min(s.comment) comment, count(*) n, max(s.decided_at) at, min(coalesce(nullif(s.data->>'proc', ''), s.data->>'dx')) as first
        from app.submissions s where s.supervisor = me.id and s.state in ('approved', 'returned') group by 1, 2, 3 order by max(s.decided_at) desc limit 50) q join app.people t on t.id = q.trainee));
end $$;
-- One evaluation in full, for the supervisor's own copy.
create function public.evaluation(person uuid, round uuid, trainee uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me app.people := app.mine(person); begin
  return (select jsonb_build_object('by', me.name, 'no', me.sup_no, 'place', (select i.name from app.institutions i where i.id = me.institution), 'ink', max(s.ink), 'cases', coalesce(jsonb_agg(app.shown(s) order by s.data->>'date', s.created_at), '[]'))
    from app.submissions s where s.supervisor = me.id and coalesce(s.round, s.id) = evaluation.round and s.trainee = evaluation.trainee and s.state in ('approved', 'returned', 'replaced'));
end $$;

/* ---------- the coordinator ---------- */
create function public.set_format(person uuid, format jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare me app.people := app.coordinates(person); begin
  if format is not null and jsonb_typeof(format) <> 'null' and (jsonb_typeof(format) <> 'object' or length(format::text) > 20000) then perform app.fail('That format could not be saved.'); end if;
  update app.institutions i set format = case when jsonb_typeof(set_format.format) = 'object' then set_format.format end where i.id = me.institution;
end $$;

/* ---------- who may call what ---------- */
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'app'::regnamespace or (p.pronamespace = 'public'::regnamespace and p.proname in ('submit_cases', 'withdraw_cases', 'my_inks', 'set_signature', 'claim_cases', 'decide_cases', 'evaluation', 'set_format')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if f::text not like 'app.%' then execute format('grant execute on function %s to authenticated', f); end if;
  end loop;
end $$;
