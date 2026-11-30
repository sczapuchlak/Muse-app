-- Read-only: confirms 20270122000100_routines on a hosted database. Every row should say ok = true.
with t(name) as (values ('routines'), ('routine_steps'), ('routine_step_templates'), ('routine_sessions'), ('routine_runs'), ('routine_settings')),
f(sig) as (values ('public.save_routine(jsonb,jsonb)'), ('public.save_routine_run(jsonb,bigint)'), ('public.finish_routine_run(jsonb)'))
select name || ': RLS on, four owner policies, no anon' as check, (select relrowsecurity from pg_class where oid = ('public.' || name)::regclass) and (select count(*) from pg_policies where schemaname = 'public' and tablename = name) = 4 and not has_table_privilege('anon', 'public.' || name, 'select,insert,update,delete') as ok from t
union all select sig || ': caller rights, signed-in only', (select not prosecdef from pg_proc where oid = sig::regprocedure) and not has_function_privilege('anon', sig, 'execute') and has_function_privilege('authenticated', sig, 'execute') from f
union all select 'history row', exists (select 1 from supabase_migrations.schema_migrations where version = '20270122000100')
union all select 'sessions outlive their routine', not exists (select 1 from pg_constraint where conrelid = 'public.routine_sessions'::regclass and contype = 'f' and confrelid = 'public.routines'::regclass);
