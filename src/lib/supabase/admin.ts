// Round C5 (owner's choice A, 26 Nov 2026): the master key on the website's
// server, for exactly four things the database cannot do itself: making a
// sign-in, setting a temporary password, removing a lost authenticator, and
// (F1, 28 Nov 2026) asking whether an address may be emailed a Library
// sign-in code (migration 0061 closed that question to everyone else).
//
// Rules, kept in this one file:
//   * Only the accounts screen's actions (src/app/(app)/accounts/actions.ts)
//     and the Library sign-in check (libraryCodeAllowed, below) use it.
//   * The accounts actions first ask the database, as the signed-in person,
//     whether a Super Admin is asking (may_manage_accounts); otherwise it is
//     never made. The Library check calls one yes-or-no function and nothing else.
//   * It is never used to read or change the Centre's records: those always
//     go through the signed-in person's own connection and the database rules.
//   * The key lives only in the web host's settings (SUPABASE_SECRET_KEY,
//     never NEXT_PUBLIC_), so it can never reach a browser.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireEnv } from "@/lib/env";

type Asker = { rpc: (fn: "may_manage_accounts") => PromiseLike<{ data: unknown; error: unknown }> };

/** The master key connection, only for a confirmed Super Admin. Null otherwise. */
export async function accountsMasterKey(asker: Asker): Promise<SupabaseClient | null> {
  const { data, error } = await asker.rpc("may_manage_accounts");
  if (error || data !== true) return null;
  return createClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("SUPABASE_SECRET_KEY"), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * F1: may this address be emailed a Library sign-in code? Only a switched-on
 * Library Operator's may. Asked with the master key, because the database
 * no longer answers this for anyone else (so nobody outside can test
 * addresses one by one). False when the key is missing or anything fails.
 */
export async function libraryCodeAllowed(email: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    console.error("Library sign-in: SUPABASE_SECRET_KEY is not set, so no code can be sent.");
    return false;
  }
  const master = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await master.rpc("library_code_allowed", { p_email: email });
  return !error && data === true;
}
