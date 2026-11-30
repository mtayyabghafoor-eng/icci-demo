-- 0067: Round G6, speed (30 Nov 2026; the Round F6 item left over).
-- The policies list shows "signed / total" for each policy. It used to read
-- every square of the sign-off grid (every person times every policy) to
-- count them on the website; the database now counts them and sends one
-- line per policy. It reads the grid as the signed-in admin, so the same
-- access rules apply. Nothing is added, changed or removed in any record.

create function public.policy_signoff_counts()
returns table (policy_id uuid, signed integer, total integer)
language sql stable security invoker set search_path = '' as $$
  select g.policy_id, (count(*) filter (where g.status = 'signed'))::integer, count(*)::integer
  from public.policy_grid g
  group by g.policy_id
$$;
revoke all on function public.policy_signoff_counts() from public, anon;
grant execute on function public.policy_signoff_counts() to authenticated, service_role;
