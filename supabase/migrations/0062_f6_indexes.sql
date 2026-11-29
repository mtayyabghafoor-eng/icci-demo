-- 0062: Round F6, speed (28 Nov 2026). Indexes only: nothing is added,
-- changed or removed in any record. Each lets the database go straight to
-- the rows a screen asks for instead of reading the whole table, which
-- matters as the years add up.
--   * The audit log, filtered by area (F2) or by who made the change, newest first.
--   * The reminder emails of one person.
--   * The rota assignments of one slot type (the rota week and templates).
--   * Expense claims by spend category, by the company paid and by the
--     suggested fund (the "All claims" filters, F4, and the Board report).
--   * Shahada entries by imam and Nikah entries by officiant (a person's page).

create index if not exists audit_log_by_table on public.audit_log (table_name, id desc);
create index if not exists audit_log_by_who on public.audit_log (changed_by, id desc);
create index if not exists reminder_deliveries_by_recipient on public.reminder_deliveries (recipient_id, run_id desc);
create index if not exists rota_assignments_slot_type on public.rota_assignments (slot_type_id);
create index if not exists expense_claims_category on public.expense_claims (category_id);
create index if not exists expense_claims_paid_to_company on public.expense_claims (paid_to_company_id) where paid_to_company_id is not null;
create index if not exists expense_claims_suggested_fund on public.expense_claims (suggested_fund_id) where suggested_fund_id is not null;
create index if not exists shahada_entries_imam on public.shahada_entries (imam_person_id);
create index if not exists nikah_entries_officiant on public.nikah_entries (officiant_person_id);
