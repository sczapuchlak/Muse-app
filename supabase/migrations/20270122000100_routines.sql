-- Rituals → Routines (V1). Additive and owner-only. "Rituals = did I do it? Routines = help me do it."
--
-- * routines: a saved sequence or single activity. An activity that grows steps keeps its id and all of its history.
-- * routine_steps: a routine's own ordered steps. Adding one from the library copies it, so later library edits never
--   reach into a routine.
-- * routine_step_templates: the person's reusable steps.
-- * routine_sessions: what actually happened. Steps, targets and results are a snapshot in `results`, so editing or
--   deleting a routine never rewrites history. Totals are derived from `results`, never stored beside them.
-- * routine_runs: the one session in progress per person (server copy, recoverable on any device), guarded by a revision.
-- * routine_settings: editable quick durations and Pomodoro defaults.
-- Rituals, wellness goals and aspirations are referenced by id plus a name snapshot; nothing here writes to them.
create table public.routines (
 id uuid primary key,
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 kind text not null check (kind in ('sequence', 'activity')),
 name text not null check (char_length(btrim(name)) between 1 and 120),
 emoji text check (char_length(emoji) between 1 and 32),
 description text check (char_length(description) <= 600),
 paint jsonb check (paint is null or jsonb_typeof(paint) = 'object'),
 timer jsonb not null default '{}' check (jsonb_typeof(timer) = 'object'),
 links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 20),
 auto_advance boolean not null default false,
 position integer not null default 0,
 archived_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (user_id, id)
);
create table public.routine_steps (
 id uuid primary key,
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 routine_id uuid not null,
 position integer not null check (position between 0 and 199),
 type text not null check (type in ('check', 'countdown', 'stopwatch', 'note', 'rest')),
 name text not null check (char_length(btrim(name)) between 1 and 160),
 config jsonb not null default '{}' check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 16384),
 created_at timestamptz not null default now(),
 foreign key (user_id, routine_id) references public.routines (user_id, id) on delete cascade
);
create index routine_steps_order on public.routine_steps (user_id, routine_id, position);
create table public.routine_step_templates (
 id uuid primary key,
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 type text not null check (type in ('check', 'countdown', 'stopwatch', 'note', 'rest')),
 name text not null check (char_length(btrim(name)) between 1 and 160),
 config jsonb not null default '{}' check (jsonb_typeof(config) = 'object' and pg_column_size(config) <= 16384),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.routine_sessions (
 id uuid primary key,
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 -- No foreign key on purpose: a deleted routine leaves its history, and `name` says what it was.
 routine_id uuid,
 name text not null check (char_length(btrim(name)) between 1 and 120),
 emoji text check (char_length(emoji) between 1 and 32),
 paint jsonb check (paint is null or jsonb_typeof(paint) = 'object'),
 mode text not null check (mode in ('sequence', 'countdown', 'stopwatch', 'pomodoro')),
 local_date date not null,
 captured_time_zone text not null check (char_length(captured_time_zone) between 1 and 64),
 started_at timestamptz not null,
 ended_at timestamptz not null,
 paused_seconds integer not null default 0 check (paused_seconds between 0 and 2592000),
 status text not null check (status in ('complete', 'partial')),
 results jsonb not null check (jsonb_typeof(results) = 'array' and jsonb_array_length(results) between 1 and 1000),
 links jsonb not null default '[]' check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 220),
 notes text check (char_length(notes) <= 2000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (ended_at >= started_at)
);
create index routine_sessions_days on public.routine_sessions (user_id, local_date desc, started_at desc);
create table public.routine_runs (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 session_id uuid not null,
 revision bigint not null default 1 check (revision > 0),
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 1048576),
 updated_at timestamptz not null default now()
);
create table public.routine_settings (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 presets integer[] not null default '{5,15,25,30}' check (cardinality(presets) between 1 and 8 and 0 < all(presets) and 1440 >= all(presets)),
 pomodoro jsonb not null default '{}' check (jsonb_typeof(pomodoro) = 'object'),
 updated_at timestamptz not null default now()
);

do $$ declare t text; begin
 foreach t in array array['routines', 'routine_steps', 'routine_step_templates', 'routine_sessions', 'routine_runs', 'routine_settings'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from public, anon, authenticated', t);
  execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  execute format('create policy owner_read on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  execute format('create policy owner_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
 end loop;
end $$;

-- A routine and its steps save together or not at all. Runs as the caller, so the policies above apply.
create function public.save_routine(p_routine jsonb, p_steps jsonb) returns void language plpgsql security invoker set search_path = '' as $$
declare rid uuid := (p_routine->>'id')::uuid;
begin
 if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
 if jsonb_typeof(p_steps) <> 'array' or jsonb_array_length(p_steps) > 200 then raise exception 'A routine holds up to 200 steps' using errcode = '22023'; end if;
 insert into public.routines as r (id, kind, name, emoji, description, paint, timer, links, auto_advance, position, archived_at)
 values (rid, p_routine->>'kind', p_routine->>'name', nullif(p_routine->>'emoji', ''), nullif(p_routine->>'description', ''), nullif(p_routine->'paint', 'null'::jsonb),
  coalesce(nullif(p_routine->'timer', 'null'::jsonb), '{}'), coalesce(nullif(p_routine->'links', 'null'::jsonb), '[]'), coalesce((p_routine->>'autoAdvance')::boolean, false), coalesce((p_routine->>'position')::integer, 0), (p_routine->>'archivedAt')::timestamptz)
 on conflict (id) do update set kind = excluded.kind, name = excluded.name, emoji = excluded.emoji, description = excluded.description, paint = excluded.paint, timer = excluded.timer,
  links = excluded.links, auto_advance = excluded.auto_advance, position = excluded.position, archived_at = excluded.archived_at, updated_at = clock_timestamp();
 delete from public.routine_steps s where s.user_id = auth.uid() and s.routine_id = rid and not exists (select 1 from jsonb_array_elements(p_steps) e where (e->>'id')::uuid = s.id);
 insert into public.routine_steps as s (id, routine_id, position, type, name, config)
 select (e->>'id')::uuid, rid, (n - 1)::integer, e->>'type', e->>'name', coalesce(nullif(e->'config', 'null'::jsonb), '{}') from jsonb_array_elements(p_steps) with ordinality as x(e, n)
 on conflict (id) do update set routine_id = excluded.routine_id, position = excluded.position, type = excluded.type, name = excluded.name, config = excluded.config;
end $$;

-- The running session. `p_expected` is the revision this device last saw (0 starts one); anything else is a conflict.
create function public.save_routine_run(p_payload jsonb, p_expected bigint) returns bigint language plpgsql security invoker set search_path = '' as $$
declare rev bigint;
begin
 if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
 if p_payload is null or jsonb_typeof(p_payload) = 'null' then
  delete from public.routine_runs where user_id = auth.uid() and revision = p_expected;
  if not found and exists (select 1 from public.routine_runs where user_id = auth.uid()) then raise exception 'This session changed on another device' using errcode = 'PT409'; end if;
  return 0;
 end if;
 if p_expected = 0 then
  insert into public.routine_runs (session_id, payload) values ((p_payload->>'id')::uuid, p_payload) on conflict (user_id) do nothing returning revision into rev;
 else
  update public.routine_runs set payload = p_payload, session_id = (p_payload->>'id')::uuid, revision = revision + 1, updated_at = clock_timestamp()
  where user_id = auth.uid() and revision = p_expected and session_id = (p_payload->>'id')::uuid returning revision into rev;
 end if;
 if rev is null then raise exception 'This session changed on another device' using errcode = 'PT409'; end if;
 return rev;
end $$;

-- Saves the finished session and clears the run in one transaction. The session id is the run's id, so a retry after a
-- lost response (or a second tab) finds it already saved and never writes it twice.
create function public.finish_routine_run(p_session jsonb) returns boolean language plpgsql security invoker set search_path = '' as $$
declare sid uuid := (p_session->>'id')::uuid; created boolean;
begin
 if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
 -- Only a run still open here, or a session already saved under this id, may finish: a discarded one cannot come back.
 perform 1 from public.routine_runs where user_id = auth.uid() and session_id = sid for update;
 if not found then
  if exists (select 1 from public.routine_sessions where id = sid and user_id = auth.uid()) then return false; end if;
  raise exception 'This session was ended on another device' using errcode = 'PT409';
 end if;
 insert into public.routine_sessions (id, routine_id, name, emoji, paint, mode, local_date, captured_time_zone, started_at, ended_at, paused_seconds, status, results, links, notes)
 values (sid, (p_session->>'routineId')::uuid, p_session->>'name', nullif(p_session->>'emoji', ''), nullif(p_session->'paint', 'null'::jsonb), p_session->>'mode', (p_session->>'date')::date, p_session->>'timeZone',
  (p_session->>'startedAt')::timestamptz, (p_session->>'endedAt')::timestamptz, coalesce((p_session->>'pausedSeconds')::integer, 0), p_session->>'status', p_session->'results', coalesce(nullif(p_session->'links', 'null'::jsonb), '[]'), nullif(p_session->>'notes', ''))
 on conflict (id) do nothing;
 created := found;
 delete from public.routine_runs where user_id = auth.uid() and session_id = sid;
 return created;
end $$;
do $$ declare f text; begin
 foreach f in array array['save_routine(jsonb,jsonb)', 'save_routine_run(jsonb,bigint)', 'finish_routine_run(jsonb)'] loop
  execute format('revoke all on function public.%s from public, anon', f);
  execute format('grant execute on function public.%s to authenticated, service_role', f);
 end loop;
end $$;
