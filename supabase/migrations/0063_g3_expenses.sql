-- 0063: Round G3, expenses (30 Nov 2026; owner's choice 2A).
--   * A claim or correction that needs two approvers can no longer get
--     stuck. Whoever entered it may withdraw it (with a reason) until it is
--     fully approved, not only before the first approval. The first
--     approver may reject it (with a reason). Approving still needs two
--     different admins who did not enter it, pay it, or enter the claim it
--     corrects; nobody approves their own entry.
--   * The Home counter "for you to approve" leaves out corrections of
--     claims this admin entered, as the Expenses page does.
--   * The Board report's "Claims without a receipt" and "Claims needing two
--     approvers" show amounts after any approved correction.
-- Nothing already recorded changes.

-- ---------------------------------------------------------------------------
-- Decisions, from 0053 with the two G3 changes.
create or replace function private.check_expense_decision() returns trigger
language plpgsql set search_path = '' as $$
declare
  c          public.expense_claims%rowtype;
  me         uuid := auth.uid();
  st         text;
  payer      uuid;
  first_by   uuid;
  over_cents integer;
  lost_cents integer;
begin
  if tg_op = 'UPDATE' then
    raise exception 'A decision on a claim never changes. If a claim is wrong, correct it with a new entry.';
  end if;
  perform private.lock_expense_claim(new.claim_id);
  select * into c from public.expense_claims x where x.id = new.claim_id;
  if c.id is null then
    raise exception 'This claim could not be found.';
  end if;
  if me is null then
    raise exception 'A claim must be decided by a signed-in admin.';
  end if;
  st := private.expense_state(c.id);
  new.note := nullif(trim(coalesce(new.note, '')), '');
  new.needs_second := false;

  if new.kind = 'withdrawn' then
    -- G3: also while it waits for its second approval, so a claim with too
    -- few uninvolved admins left to decide never stays stuck.
    if st not in ('waiting', 'second') then
      raise exception 'Only a claim still waiting for a decision (or for its second approval) can be withdrawn.';
    end if;
    if me is distinct from c.created_by then
      raise exception 'Only the person who entered this claim can withdraw it.';
    end if;
    if new.note is null then
      raise exception 'Say why the claim is being withdrawn.';
    end if;
    new.fund_id := null;
    return new;
  end if;

  if st in ('approved', 'rejected', 'withdrawn') then
    raise exception 'This claim has already been decided (%). Nothing more can be decided on it.', st;
  end if;
  if new.kind = 'approved' and st = 'second' then
    raise exception 'This claim already has its first approval. It now needs a second approver.';
  end if;
  if new.kind = 'second_approved' and st <> 'second' then
    raise exception 'This claim does not need a second approval.';
  end if;
  if me = c.created_by then
    raise exception 'You entered this claim, so a different admin must decide on it. Nobody can approve their own entry.';
  end if;
  -- 0053: nor on a correction of a claim they entered.
  if c.kind = 'correction' and me = (select o.created_by from public.expense_claims o where o.id = c.corrects_id) then
    raise exception 'You entered the claim this corrects, so a different admin must decide on the correction.';
  end if;
  payer := private.person_account(c.paid_by_person_id);
  if payer is not null and me = payer then
    raise exception 'You paid this money yourself, so a different admin must decide on it.';
  end if;
  if private.my_person_id() is null then
    raise exception 'Your account is not linked to your record in People, so you cannot approve or reject expense claims yet. Ask a Super Admin to link it.';
  end if;
  -- G3: the first approver may still reject (with a reason); only the
  -- second approval must come from someone else.
  if st = 'second' and new.kind = 'second_approved' then
    select d.created_by into first_by from public.expense_decisions d where d.claim_id = c.id and d.kind = 'approved';
    if me = first_by then
      raise exception 'You gave the first approval, so a different admin must give the second.';
    end if;
  end if;

  if new.kind = 'rejected' then
    if new.note is null then
      raise exception 'Rejecting a claim needs a reason.';
    end if;
    new.fund_id := null;
    return new;
  end if;

  if new.kind = 'approved' and new.fund_id is null then
    raise exception 'Choose the fund this money comes from.';
  end if;
  if new.fund_id is not null and not exists (select 1 from public.expense_funds x where x.id = new.fund_id and x.active) then
    raise exception 'That fund is switched off. Choose another.';
  end if;
  if new.kind = 'approved' then
    select s.amount_cents into over_cents from public.app_settings s where s.key = 'second_approval_cents';
    select s.amount_cents into lost_cents from public.app_settings s where s.key = 'lost_receipt_second_cents';
    new.needs_second := c.amount_cents > coalesce(over_cents, 50000)
      or (c.receipt_lost_reason is not null and c.amount_cents > coalesce(lost_cents, 5000));
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Home counters, from 0050 with one rule added.
create or replace function public.expense_counters()
returns table (for_me integer, waiting integer, owed_people integer, owed_cents bigint, linked boolean)
language plpgsql stable security invoker set search_path = '' as $$
declare
  me     uuid := auth.uid();
  linked boolean := private.my_person_id() is not null;
begin
  if not private.has_role('super_admin', 'centre_admin', 'finance') then
    raise exception 'Only a Super Admin, Centre Admin or Finance can see these counters.' using errcode = '42501';
  end if;
  return query select
    (select count(*)::integer from public.expense_entries e
      where linked and e.state in ('waiting', 'second')
        and e.created_by is distinct from me
        and private.person_account(e.paid_by_person_id) is distinct from me
        and (e.state = 'waiting' or e.first_by is distinct from me)
        -- G3: nor a correction of a claim this admin entered (0053's rule),
        -- so Home and the Expenses page give the same number.
        and not (e.kind = 'correction' and exists (
          select 1 from public.expense_claims o where o.id = e.corrects_id and o.created_by = me))),
    (select count(*)::integer from public.expense_entries e where e.state in ('waiting', 'second')),
    (select count(distinct l.paid_by_person_id)::integer from public.expense_claim_list l where l.owed_cents > 0),
    (select coalesce(sum(l.owed_cents), 0)::bigint from public.expense_claim_list l where l.owed_cents > 0),
    linked;
end $$;
revoke all on function public.expense_counters() from public, anon;
grant execute on function public.expense_counters() to authenticated;

-- ---------------------------------------------------------------------------
-- The Board report, from 0054 with the two amounts corrected.
create or replace function public.board_report(p_month text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  d0     date;
  t0     timestamptz;
  t1     timestamptz;
  today  date := private.today_in_dublin();
  during jsonb;
  as_at  jsonb;
begin
  if not private.has_role('super_admin', 'centre_admin', 'finance') then
    raise exception 'Only a Super Admin, Centre Admin or Finance can see the Board report.' using errcode = '42501';
  end if;
  if p_month is null or p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' then
    raise exception 'Choose a month, for example 2026-11.';
  end if;
  d0 := (p_month || '-01')::date;
  t0 := d0::timestamp at time zone 'Europe/Dublin';
  t1 := (d0 + interval '1 month')::timestamp at time zone 'Europe/Dublin';

  with e as (
    select * from public.expense_entries x where x.state = 'approved'
  ),
  claims_m as (
    select * from e where e.kind = 'claim' and e.approved_at >= t0 and e.approved_at < t1
  ),
  corr_m as (
    select c.category_id, c.fund_id, c.amount_cents, prev.category_id as old_category, prev.fund_id as old_fund, prev.amount_cents as old_amount
    from e c
    cross join lateral (
      select x.category_id, x.fund_id, x.amount_cents
      from e x
      where x.id = c.corrects_id
         or (x.corrects_id = c.corrects_id and (x.approved_at < c.approved_at or (x.approved_at = c.approved_at and x.id < c.id)))
      order by (x.kind = 'correction') desc, x.approved_at desc, x.id desc
      limit 1
    ) prev
    where c.kind = 'correction' and c.approved_at >= t0 and c.approved_at < t1
  ),
  lines as (
    select category_id, fund_id, amount_cents from claims_m
    union all select category_id, fund_id, amount_cents from corr_m
    union all select old_category, old_fund, -old_amount from corr_m
  ),
  rep as (
    select r.id, r.created_at, r.withdrawn_at, coalesce((select sum(l.amount_cents) from public.expense_repayment_claims l where l.repayment_id = r.id), 0) as total
    from public.expense_repayments r
  ),
  disposals as (
    select ev.disposal_route, ev.sale_price_cents
    from public.asset_events ev
    where ev.kind = 'disposal' and ev.status = 'approved' and ev.decided_at >= t0 and ev.decided_at < t1
  )
  select jsonb_build_object(
    'spend_cents', (select coalesce(sum(amount_cents), 0) from lines),
    'by_category', (select coalesce(jsonb_agg(jsonb_build_object('name', g.name, 'cents', g.cents) order by g.cents desc, g.name), '[]'::jsonb)
                    from (select ec.name, sum(l.amount_cents) as cents from lines l join public.expense_categories ec on ec.id = l.category_id
                          group by ec.name having sum(l.amount_cents) <> 0) g),
    'by_fund', (select coalesce(jsonb_agg(jsonb_build_object('name', g.name, 'restricted', g.restricted, 'cents', g.cents) order by g.restricted, g.name), '[]'::jsonb)
                from (select ef.name, ef.restricted, sum(l.amount_cents) as cents from lines l join public.expense_funds ef on ef.id = l.fund_id
                      group by ef.name, ef.restricted having sum(l.amount_cents) <> 0) g),
    'claims_approved', (select count(*) from claims_m),
    'corrections_approved', (select count(*) from corr_m),
    -- G3: the amounts as they stand after any approved correction (a
    -- €5,000 typo corrected to €50 counts as €50); the count is still the
    -- claims that needed two approvers when they were approved.
    'no_receipt', (select jsonb_build_object('count', count(*), 'cents', coalesce(sum(cl.current_amount_cents), 0))
                   from claims_m m join public.expense_claim_list cl on cl.id = m.id where m.receipt_lost_reason is not null),
    'over_amount', (select jsonb_build_object('count', count(*), 'cents', coalesce(sum(cl.current_amount_cents), 0))
                    from claims_m m join public.expense_claim_list cl on cl.id = m.id where m.needs_second),
    'repaid', (select jsonb_build_object('count', count(*), 'cents', coalesce(sum(total), 0)) from rep where created_at >= t0 and created_at < t1),
    'repaid_withdrawn', (select jsonb_build_object('count', count(*), 'cents', coalesce(sum(total), 0)) from rep where withdrawn_at >= t0 and withdrawn_at < t1),
    'tickets_opened', (select count(*) from public.maintenance_tickets t where t.created_at >= t0 and t.created_at < t1),
    'tickets_closed', (select count(*) from public.maintenance_tickets t where t.closed_at >= t0 and t.closed_at < t1),
    'items_registered', (select count(*) from public.items i where i.created_at >= t0 and i.created_at < t1),
    'disposals', (select count(*) from disposals),
    'disposals_by_route', (select coalesce(jsonb_agg(jsonb_build_object('route', g.route, 'count', g.n) order by g.n desc, g.route), '[]'::jsonb)
                           from (select coalesce(disposal_route, 'not_recorded') as route, count(*) as n from disposals group by 1) g),
    'sold_cents', (select coalesce(sum(sale_price_cents), 0) from disposals),
    'stocktakes_finished', (select count(*) from public.stocktakes st where st.submitted_at >= t0 and st.submitted_at < t1),
    'loans', (select count(*) from public.library_loans ll where ll.created_at >= t0 and ll.created_at < t1),
    'returns', (select count(*) from public.library_loan_entries le where le.kind = 'returned' and le.created_at >= t0 and le.created_at < t1),
    'copies_added', (select count(*) from public.library_copies lc where lc.created_at >= t0 and lc.created_at < t1),
    'copies_lost', (select count(*) from public.library_copy_entries ce where ce.kind = 'lost' and ce.created_at >= t0 and ce.created_at < t1)
  ) into during;

  select jsonb_build_object(
    'claims_waiting', (select count(*) from public.expense_entries x where x.state in ('waiting', 'second')),
    'waiting_from_month', (select count(*) from public.expense_entries x
                           where x.kind = 'claim' and x.state in ('waiting', 'second')
                             and x.receipt_date >= d0 and x.receipt_date < (d0 + interval '1 month')::date),
    'owed_cents', (select coalesce(sum(l.owed_cents), 0) from public.expense_claim_list l where l.owed_cents > 0),
    'owed_people', (select count(distinct l.paid_by_person_id) from public.expense_claim_list l where l.owed_cents > 0),
    'overpaid_cents', (select coalesce(-sum(l.owed_cents), 0) from public.expense_claim_list l where l.owed_cents < 0),
    'overpaid_people', (select count(distinct l.paid_by_person_id) from public.expense_claim_list l where l.owed_cents < 0),
    'receipts_unclaimed', (select count(*) from storage.objects o
                           where o.bucket_id = 'expense-receipts'
                             and not exists (select 1 from public.expense_files f where f.file_path = o.name)),
    'assets_good', (select count(*) from public.items i where i.kind = 'fixed_asset' and i.condition = 'good'),
    'assets_fair', (select count(*) from public.items i where i.kind = 'fixed_asset' and i.condition = 'fair'),
    'assets_damaged', (select count(*) from public.items i where i.kind = 'fixed_asset' and i.condition = 'damaged'),
    'assets_missing', (select count(*) from public.items i where i.kind = 'fixed_asset' and i.condition = 'missing'),
    'assets_value_cents', (select coalesce(sum(i.value_cents), 0) from public.items i where i.kind = 'fixed_asset' and i.condition <> 'disposed'),
    'stock_low', (select count(*) from public.stock_levels sl where sl.status = 'low'),
    'stock_out', (select count(*) from public.stock_levels sl where sl.status = 'out'),
    'tickets_open', (select count(*) from public.maintenance_tickets t where t.status <> 'closed'),
    'tickets_urgent', (select count(*) from public.maintenance_tickets t where t.status <> 'closed' and t.priority = 'urgent'),
    'vetting_valid', (select count(*) from public.people_vetting pv where pv.active and pv.status = 'valid'),
    'vetting_due', (select count(*) from public.people_vetting pv where pv.active and pv.status = 'due'),
    'vetting_expired', (select count(*) from public.people_vetting pv where pv.active and pv.status = 'expired'),
    'vetting_none', (select count(*) from public.people_vetting pv where pv.active and pv.status = 'none'),
    'training_expired', (select count(*) from public.people_training pt where pt.active and pt.status = 'expired'),
    'signoffs_unsigned', (select count(*) from public.policy_grid g where g.status = 'unsigned'),
    'signoffs_overdue', (select count(*) from public.policy_grid g where g.status = 'overdue'),
    'renewals_overdue', (select count(*) from public.renewals_register rr where rr.status = 'overdue'),
    'renewals_due_30', (select count(*) from public.renewals_register rr where rr.status = 'due' and rr.due_on <= today + 30),
    'books_overdue', (select count(*) from public.library_copy_list s where s.status = 'overdue')
  ) into as_at;

  return jsonb_build_object('month', p_month, 'made_at', now(), 'during', during, 'as_at', as_at);
end $$;
