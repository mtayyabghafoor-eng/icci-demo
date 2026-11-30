-- 0065: Round G4, the health page (30 Nov 2026; owner's choice 4A).
-- The health page (src/app/api/health/route.ts) asks the database whether
-- it is there. It used to ask for the data service's front page, which
-- Supabase's cloud now shows only to the master key, so the page said
-- "not ok" while all was well. Now it asks this one question, which only
-- answers "yes": it reads no table and reveals nothing. Anyone may ask it,
-- as anyone can already see the website is up.

create function public.health_ping() returns boolean
language sql immutable set search_path = '' as $$
  select true
$$;
revoke all on function public.health_ping() from public;
grant execute on function public.health_ping() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- The database's own security check, from 0056, allowing this one question.
create or replace function public.security_problems()
returns table (object_kind text, object_name text, problem text)
language sql stable security definer set search_path = '' as $$
  -- Views must apply the reader's own access rules.
  select 'view', c.relname::text, 'does not apply the reader''s own access rules'
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('v', 'm')
    and (c.relkind = 'm' or not exists (
      select 1 from pg_catalog.unnest(coalesce(c.reloptions, '{}'::text[])) o
      where o in ('security_invoker=true', 'security_invoker=on', 'security_invoker=1')))
  union all
  -- Signed-out visitors must not reach any table or view.
  select 'anon_access', c.relname::text, 'signed-out visitors have access'
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
    and pg_catalog.has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
  union all
  -- Round C3: nor any number counter.
  select 'anon_sequence', n.nspname || '.' || c.relname, 'signed-out visitors can read or change this number counter'
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'private') and c.relkind = 'S'
    -- (asked only of counters: the check fails on any other kind of object)
    and case when c.relkind = 'S' then pg_catalog.has_sequence_privilege('anon', c.oid, 'USAGE, SELECT, UPDATE') else false end
  union all
  -- Round C3: and no signed-in admin may reset one.
  select 'sequence_reset', n.nspname || '.' || c.relname, 'signed-in admins can reset this number counter'
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'private') and c.relkind = 'S'
    and case when c.relkind = 'S' then pg_catalog.has_sequence_privilege('authenticated', c.oid, 'UPDATE') else false end
  union all
  -- ... or any database function, except the daily reminder timer's two,
  -- which do nothing without its secret key, the Library sign-in check, and
  -- (G4) the health check's "I'm here", which reads nothing.
  select 'function_open', n.nspname || '.' || p.proname, 'signed-out visitors can run it'
  from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private')
    and pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
    and not (n.nspname = 'public'
             and p.oid in ('public.run_reminders(text)'::pg_catalog.regprocedure,
                           'public.record_reminder_deliveries(bigint, jsonb, text)'::pg_catalog.regprocedure,
                           'public.library_code_allowed(text)'::pg_catalog.regprocedure,
                           'public.health_ping()'::pg_catalog.regprocedure))
  union all
  -- Functions with the owner's rights must fix where they look things up.
  select 'function_search_path', n.nspname || '.' || p.proname, 'runs with the owner''s rights but does not fix search_path'
  from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosecdef
    and not exists (select 1 from pg_catalog.unnest(coalesce(p.proconfig, '{}'::text[])) cfg where cfg like 'search_path=%')
  union all
  -- No rule may depend on a setting that could be switched on by hand.
  select 'setting_flag', n.nspname || '.' || p.proname, 'relies on a setting that could be switched on by hand'
  from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosrc ~* 'current_setting\s*\(\s*''icci\.'
  union all
  -- Access rules must check the role once per search, not once per row.
  select 'policy_per_row', pol.schemaname || '.' || pol.tablename || '.' || pol.policyname,
         'checks the role or the signed-in person once for every row'
  from pg_catalog.pg_policies pol
  where pol.schemaname in ('public', 'storage')
    and pg_catalog.regexp_replace(coalesce(pol.qual, '') || ' ' || coalesce(pol.with_check, ''),
          '\( SELECT (private\.has_role|private\.current_app_role|auth\.uid)\(', '', 'g')
        ~ '(private\.has_role|private\.current_app_role|auth\.uid)\('
  union all
  -- No file store may be public.
  select 'public_bucket', b.id::text, 'files can be opened without signing in'
  from storage.buckets b
  where b.public
$$;
revoke all on function public.security_problems() from public, anon, authenticated;
grant execute on function public.security_problems() to service_role;
