-- 0066: Round G5, the rota (30 Nov 2026).
--   * Someone whose Garda vetting has run out is shown as "expired", not as
--     "applied for, not through yet", when their only application is older
--     than that vetting.
--   * A prayer time changed after a week was published marks those prayer
--     slots as changed, so "Publish again" no longer says "No changes".
-- Nothing already recorded changes.

-- ---------------------------------------------------------------------------
-- The warnings, from 0029 with the vetting rule corrected.
create or replace view public.rota_warnings with (security_invoker = true) as
select e.id as assignment_id, e.week_id, e.assignment_date, e.person_id,
       'double_booked'::text as kind, o.id as other_assignment_id, null::text as vetting
from public.rota_entries e
join public.rota_entries o
  on o.person_id = e.person_id and o.assignment_date = e.assignment_date and o.id <> e.id
where e.person_id is not null
  and e.start_min is not null and e.end_min is not null
  and o.start_min is not null and o.end_min is not null
  and e.start_min < o.end_min and o.start_min < e.end_min
union all
select e.id, e.week_id, e.assignment_date, e.person_id,
       'vetting', null,
       case
         -- G5: "applied" only for an application made since the last vetting;
         -- an old application followed by a vetting that has run out is "expired".
         when exists (select 1 from public.vetting_records v
                      where v.person_id = e.person_id and v.withdrawn_at is null
                        and v.kind = 'applied' and v.happened_on <= e.assignment_date
                        and not exists (select 1 from public.vetting_records g
                                        where g.person_id = e.person_id and g.withdrawn_at is null and g.kind = 'vetted'
                                          and g.happened_on >= v.happened_on and g.happened_on <= e.assignment_date)) then 'applied'
         when exists (select 1 from public.vetting_records v
                      where v.person_id = e.person_id and v.withdrawn_at is null
                        and v.kind = 'vetted' and v.happened_on <= e.assignment_date) then 'expired'
         else 'none'
       end
from public.rota_entries e
join public.rota_slot_types st on st.id = e.slot_type_id
join public.people p on p.id = e.person_id
join public.person_roles r on r.id = p.person_role_id
left join lateral (
  select x.kind from public.vetting_records x
  where x.person_id = p.id and x.withdrawn_at is null and x.happened_on <= e.assignment_date
  order by x.happened_on desc, x.id desc limit 1
) latest on true
where (st.needs_vetting or (r.needs_vetting and latest.kind is distinct from 'not_required'))
  and not exists (
    select 1 from public.vetting_records v
    where v.person_id = e.person_id and v.withdrawn_at is null and v.kind = 'vetted'
      and v.happened_on <= e.assignment_date and v.expires_on >= e.assignment_date
  )
union all
select e.id, e.week_id, e.assignment_date, e.person_id, 'no_prayer_time', null, null
from public.rota_entries e
where e.slot_group in ('prayer', 'jumuah') and e.starts_at is null;

-- ---------------------------------------------------------------------------
-- What has changed since a publication, from 0030 with times compared too.
create or replace function private.rota_changes_since(p_week_id uuid, p_publication_id bigint)
returns table (kind text, assignment_id bigint)
language sql stable security invoker set search_path = '' as $$
  with recursive pub as (
    select (e ->> 'id')::bigint as id, e ->> 'starts_at' as starts_at
    from public.rota_publications p
    cross join lateral jsonb_array_elements(coalesce(p.frozen_copy -> 'entries', '[]'::jsonb)) e
    where p.id = p_publication_id and p.week_id = p_week_id
  ),
  chain as (
    select pub.id as start_id, a.id, a.removed_at
    from pub join public.rota_assignments a on a.id = pub.id
    union all
    select c.start_id, a.id, a.removed_at
    from chain c join public.rota_assignments a on a.replaces_id = c.id
  )
  select 'changed'::text, a.id
  from public.rota_assignments a
  where p_publication_id is not null
    and a.week_id = p_week_id and a.removed_at is null
    and not exists (select 1 from pub where pub.id = a.id)
  union all
  -- G5: a slot still there whose time moved since it was published (a prayer
  -- time changed after publishing), so the slot is marked and can be published.
  select 'changed'::text, e.id
  from public.rota_entries e
  join pub on pub.id = e.id
  where p_publication_id is not null
    and e.week_id = p_week_id
    and to_char(e.starts_at, 'HH24:MI') is distinct from pub.starts_at
  union all
  select 'removed'::text, pub.id
  from pub
  where not exists (select 1 from chain c where c.start_id = pub.id and c.removed_at is null)
$$;
