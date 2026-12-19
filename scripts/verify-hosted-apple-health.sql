-- Read-only Apple Health schema verification; no personal data is returned.
with checks(item, ok) as (
 select 'migration recorded', exists(select 1 from supabase_migrations.schema_migrations where version='20270123000100')
 union all select 'daily totals table', to_regclass('public.health_daily_metrics') is not null
 union all select 'RLS enabled', coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.health_daily_metrics')),false)
 union all select 'four authenticated owner policies', (select count(*) from pg_policies where schemaname='public' and tablename='health_daily_metrics' and roles=array['authenticated']::name[] and qual like '%auth.uid()%')=3 and exists(select 1 from pg_policies where schemaname='public' and tablename='health_daily_metrics' and cmd='INSERT' and with_check like '%auth.uid()%')
 union all select 'no anonymous grants', not exists(select 1 from information_schema.role_table_grants where table_schema='public' and table_name='health_daily_metrics' and grantee in ('anon','PUBLIC'))
 union all select 'authenticated CRUD', (select count(*) from information_schema.role_table_grants where table_schema='public' and table_name='health_daily_metrics' and grantee='authenticated' and privilege_type in ('SELECT','INSERT','UPDATE','DELETE'))=4
 union all select 'one total per user/date/type', exists(select 1 from pg_constraint where conrelid=to_regclass('public.health_daily_metrics') and contype='p' and pg_get_constraintdef(oid) like '%user_id, local_date, metric%')
 union all select 'recent totals index', to_regclass('public.health_daily_metrics_recent') is not null
 union all select 'revision trigger', exists(select 1 from pg_trigger where tgrelid=to_regclass('public.health_daily_metrics') and tgname='touch_health_daily_metrics' and not tgisinternal)
 union all select 'health ritual accepted', muse_private.valid_ritual_connection('{"metric":"health","typeId":"steps","threshold":10000,"since":"2026-12-01"}'::jsonb,'checkbox')
 union all select 'health key required', not muse_private.valid_ritual_connection('{"metric":"health","since":"2026-12-01"}'::jsonb,'checkbox')
 union all select 'existing water ritual accepted', muse_private.valid_ritual_connection('{"metric":"water","unit":"oz","threshold":64,"since":"2026-12-01"}'::jsonb,'checkbox')
)
select item, ok from checks;
