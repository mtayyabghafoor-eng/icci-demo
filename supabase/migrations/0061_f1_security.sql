-- 0061: Round F1, security (28 Nov 2026).
--   * The Library sign-in check ("is this a switched-on Library Operator's
--     address?") answers only the website's own server from now on. Before,
--     anyone holding the site's public key could ask it about any address,
--     one after another, and learn who the Library Operators are. The sign-in
--     page itself never told; now the database does not either. The server
--     asks with its master key (src/lib/supabase/admin.ts, libraryCodeAllowed).
--     ONLINE: push this only once SUPABASE_SECRET_KEY is in the web host's
--     settings, or Library sign-in stops sending codes there.
--   * The register number counters (migration 0060) get row-level security
--     like every other table, for consistency. Only the numbering function,
--     which runs with its owner's rights, ever touches them.
--   * end_sessions_of: a two-factor reset or switching an account off ends
--     every sign-in that account has open (below).

revoke execute on function public.library_code_allowed(text) from public, anon, authenticated;
grant execute on function public.library_code_allowed(text) to service_role;

alter table private.register_counters enable row level security;

-- ---------------------------------------------------------------------------
-- A lost phone or a switched-off account: end every sign-in that account has
-- open, on every device, straight away. Before, a two-factor reset left an
-- open session on the lost phone able to carry on and renew itself. Only a
-- Super Admin may ask, never for their own account (like every other
-- account action). It removes the technical sign-in sessions only (as
-- signing out does); nothing the Centre records is touched, and the account
-- screen writes down what was done, as before.
create function public.end_sessions_of(p_account uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  ended integer;
begin
  if not public.may_manage_accounts() then
    raise exception 'Your account is not allowed to do this.';
  end if;
  if p_account = auth.uid() then
    raise exception 'You cannot do this to your own account.';
  end if;
  delete from auth.sessions where user_id = p_account;
  get diagnostics ended = row_count;
  return ended;
end
$$;
revoke all on function public.end_sessions_of(uuid) from public, anon;
grant execute on function public.end_sessions_of(uuid) to authenticated;
