begin;
create schema physics_force;
revoke all on schema physics_force from public, anon, authenticated;

create table physics_force.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  suspended boolean not null default false
);
create table physics_force.administrators (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table physics_force.events (
  seq bigint generated always as identity primary key,
  user_id uuid not null references physics_force.members(user_id) on delete cascade,
  event_id uuid not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  unique (user_id, event_id)
);
create index physics_events_user_seq on physics_force.events(user_id, seq);
alter table physics_force.members enable row level security;
alter table physics_force.administrators enable row level security;
alter table physics_force.events enable row level security;
create policy physics_own_member on physics_force.members for select to authenticated
  using (user_id = (select auth.uid()));
create policy physics_own_events on physics_force.events for select to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from physics_force.members m where m.user_id = (select auth.uid()) and not m.suspended
  ));
revoke all on all tables in schema physics_force from public, anon, authenticated;
revoke all on all sequences in schema physics_force from public, anon, authenticated;

-- A single member row lock serializes event allocation and reads for each learner.
-- It also prevents late-committing events falling behind an already acknowledged cursor.
create function public.physics_force_sync(in_events jsonb default '[]', after_seq bigint default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  learner uuid := auth.uid();
  disabled boolean;
  ev jsonb;
  patch jsonb;
  batch jsonb;
  last_seq bigint;
begin
  if learner is null then raise exception 'physics_auth_required' using errcode = '42501'; end if;
  if in_events is null or jsonb_typeof(in_events) <> 'array' or jsonb_array_length(in_events) > 40
     or after_seq is null or after_seq < 0 then raise exception 'physics_invalid_batch'; end if;
  insert into physics_force.members(user_id) values (learner) on conflict (user_id) do nothing;
  select m.suspended into strict disabled from physics_force.members m where m.user_id = learner for update;
  if disabled then raise exception 'physics_suspended' using errcode = '42501'; end if;
  for ev in select value from jsonb_array_elements(in_events) loop
    if jsonb_typeof(ev) <> 'object' or not (ev ?& array['id','writer','at','patches'])
       or ev->>'id' !~ '^[0-9a-fA-F-]{36}$' or ev->>'writer' !~ '^[0-9a-fA-F-]{36}$'
       or ev->>'at' !~ '^[0-9]{1,16}$' or (ev->>'at')::numeric > 9007199254740991
       or jsonb_typeof(ev->'patches') <> 'array' or jsonb_array_length(ev->'patches') not between 1 and 256
       or octet_length(ev::text) > 500000 then raise exception 'physics_invalid_event'; end if;
    for patch in select value from jsonb_array_elements(ev->'patches') loop
      if jsonb_typeof(patch->'p') is distinct from 'array' or jsonb_array_length(patch->'p') not between 1 and 24
         or exists (select from jsonb_array_elements(patch->'p') as part(elem)
           where jsonb_typeof(elem) <> 'string' or length(elem #>> '{}') not between 1 and 256
             or elem #>> '{}' in ('__proto__','prototype','constructor'))
         or not (patch ? 'v' or coalesce(patch->'del' = 'true'::jsonb,false)) then raise exception 'physics_invalid_field'; end if;
    end loop;
    insert into physics_force.events(user_id,event_id,payload) values (learner,(ev->>'id')::uuid,ev)
      on conflict (user_id,event_id) do nothing;
    if not found and not exists(select from physics_force.events e
       where e.user_id = learner and e.event_id = (ev->>'id')::uuid and e.payload = ev) then
      raise exception 'physics_event_id_conflict';
    end if;
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('seq', r.seq, 'event', r.payload) order by r.seq), '[]'), max(r.seq)
  into batch, last_seq from (
    select e.seq,e.payload from physics_force.events e where e.user_id = learner and e.seq > after_seq order by e.seq limit 100
  ) r;
  return jsonb_build_object('events',batch,'more',exists(select from physics_force.events e
      where e.user_id=learner and e.seq > coalesce(last_seq,after_seq)),
    'admin',exists(select from physics_force.administrators a where a.user_id=learner));
end $$;

create function physics_force.check_admin() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists(select from physics_force.administrators a
    join physics_force.members m using(user_id) where a.user_id=auth.uid() and not m.suspended)
  then raise exception 'physics_admin_required' using errcode='42501'; end if;
end $$;

create function public.physics_force_set_suspended(learner_id uuid, is_suspended boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform physics_force.check_admin();
  if learner_id=auth.uid() then raise exception 'physics_cannot_suspend_self'; end if;
  update physics_force.members set suspended=is_suspended where user_id=learner_id;
  if not found then raise exception 'physics_unknown_learner'; end if;
end $$;

create function public.physics_force_roster(page_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform physics_force.check_admin();
  if page_offset is null or page_offset < 0 then raise exception 'physics_invalid_page'; end if;
  with members as (
    select m.*,u.email from physics_force.members m join auth.users u on u.id=m.user_id
    order by m.joined_at,m.user_id limit 50 offset page_offset
  ), fields as (
    select distinct on (e.user_id,p->'p') e.user_id,p->'p' as path,p->'v' as value
    from physics_force.events e join members m using(user_id)
    cross join lateral jsonb_array_elements(e.payload->'patches') p
    where (p->'p'->>0 in ('quiz','last') or (p->'p'->>0='curriculum' and p->'p'->>2='quiz'))
    order by e.user_id,p->'p',(e.payload->>'at')::bigint desc,e.event_id desc
  ), questions as (
    select user_id,path->>1 as record,split_part(path->>1,'/',1) as topic,
      bool_or(path->>2='correct' and value='true') as correct,
      bool_or(path->>2='first' and value is not null) as answered,
      bool_or(path->>2='seen' and value='true') as seen,
      bool_or(path->>2='correct' and value='false') as wrong
    from fields where path->>0='quiz' group by user_id,path->>1
    union all
    select user_id, path->>3 as record, regexp_replace(path->>1,'^curriculum:','') as topic,
      bool_or(path->>4='passed' and value='true') as correct,
      bool_or(path->>4 in ('choice','wrong') and value is not null) as answered,
      false as seen, bool_or(path->>4='wrong' and value='true') as wrong
    from fields where path->>0='curriculum' and path->>2='quiz'
    group by user_id,path->>1,path->>3
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id',m.user_id,'email',m.email,'suspended',m.suspended,
      'answered',(select count(*) from questions q where q.user_id=m.user_id and q.answered),
      'correct',(select count(*) from questions q where q.user_id=m.user_id and q.correct),
      'weak',(select coalesce(jsonb_agg(s.topic order by s.topic),'[]') from
        (select distinct q.topic from questions q
          where q.user_id=m.user_id and q.topic<>'book' and not coalesce(q.correct,false)
            and (q.wrong or q.seen)) s),
      'last',(select f.value from fields f where f.user_id=m.user_id and f.path='["last"]'),
      'active',(select max(e.received_at) from physics_force.events e where e.user_id=m.user_id)
    ) order by m.joined_at,m.user_id),'[]') into result from members m;
  return result;
end $$;
revoke all on function physics_force.check_admin() from public, anon, authenticated;
revoke all on function public.physics_force_sync(jsonb,bigint),
  public.physics_force_roster(integer),public.physics_force_set_suspended(uuid,boolean) from public,anon,authenticated;
grant execute on function public.physics_force_sync(jsonb,bigint),
  public.physics_force_roster(integer),public.physics_force_set_suspended(uuid,boolean) to authenticated;
commit;
