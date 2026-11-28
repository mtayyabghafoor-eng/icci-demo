"use server";
// What happens when a register form is sent (Phase 6). Runs on the web
// server as the signed-in admin: the database decides what is allowed
// (Super Admin only, numbers, corrections of the newest version only,
// cancelling once with a reason, nothing ever changed or deleted).
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/current-admin";
import { formGetAll, formGetter } from "@/lib/forms";
import { NOT_FOUND, anyBad, isDate, isId, orNull } from "@/lib/action-input";
import { friendlyRegisterError, isRegisterKind, MAY_SEE_REGISTERS, parseEntryForm, parseReason, REGISTER, registerSearchCookie, type RegisterKind } from "@/lib/registers/rules";
import { todayInDublin } from "@/lib/vetting/rules";
import { onCallOn } from "./data";

export type EntryFormState = { error: string | null };

/** Records a new entry, or (with `correctsId`) a corrected version of one. */
export async function saveEntry(kind: RegisterKind, correctsId: number | null, _state: EntryFormState, form: FormData): Promise<EntryFormState> {
  // Round C3: what the browser handed over is checked first.
  if (anyBad(isRegisterKind(kind), orNull(isId)(correctsId))) return { error: NOT_FOUND };
  const parsed = parseEntryForm(kind, formGetter(form), formGetAll(form), todayInDublin());
  if (!parsed.ok) return { error: parsed.error };
  const values: Record<string, unknown> = { ...parsed.values };
  if (correctsId !== null) {
    const reason = parseReason(formGetter(form)("correction_reason"), "correction");
    if (!reason.ok) return { error: reason.error };
    values.corrects_id = correctsId;
    values.correction_reason = reason.values;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from(REGISTER[kind].table).insert(values).select("first_id").single();
  if (error) return { error: friendlyRegisterError(error.message) };
  redirect(`/registers/${kind}/${data.first_id}?done=${correctsId === null ? "added" : "corrected"}`);
}

/** Cancels the newest version of an entry, with a reason. */
export async function cancelEntry(kind: RegisterKind, entryId: number, versionId: number, form: FormData): Promise<void> {
  if (anyBad(isRegisterKind(kind), isId(entryId), isId(versionId))) notFound();
  const reason = parseReason(formGetter(form)("reason"), "cancel");
  if (!reason.ok) redirect(`/registers/${kind}/${entryId}?done=cancel-reason`);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from(REGISTER[kind].table)
    .update({ cancelled_reason: reason.values })
    .eq("id", versionId)
    .eq("first_id", entryId)
    .select("id");
  if (error) redirect(`/registers/${kind}/${entryId}?done=cancel-refused`);
  if (!data?.length) redirect(`/registers/${kind}/${entryId}?done=not-allowed`);
  redirect(`/registers/${kind}/${entryId}?done=cancelled`);
}

/** The funeral form asks who the rota had on "Funeral on call" for the date picked. */
export async function onCallFor(day: string): Promise<string[]> {
  if (!isDate(day)) return [];
  const me = await requireAdmin();
  if (!MAY_SEE_REGISTERS.includes(me.roleCode)) return [];
  return onCallOn(await createClient(), day);
}

/**
 * F1 (28 Nov 2026): a register search sent without the words in the web
 * address. A name typed here (a person who died, a convert, a couple) would
 * otherwise sit in the address bar, the browser's history and the web host's
 * logs. The words are kept for 30 minutes in a cookie only this website
 * reads, and the page is opened with the year and the "show" choice only.
 * A sign-out forgets them (src/lib/auth/rules.ts, SIGN_OUT_FORGETS).
 */
export async function findInRegister(kind: RegisterKind, form: FormData): Promise<void> {
  if (!isRegisterKind(kind)) notFound();
  const me = await requireAdmin();
  if (!MAY_SEE_REGISTERS.includes(me.roleCode)) notFound();
  const get = formGetter(form);
  const words = (get("q") ?? "").trim().slice(0, 80);
  const jar = await cookies();
  if (words) jar.set(registerSearchCookie(kind), words, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 60, secure: process.env.NODE_ENV === "production" });
  else jar.delete(registerSearchCookie(kind));
  const u = new URLSearchParams();
  const year = get("year");
  const show = get("show");
  if (year && /^d{4}$/.test(year)) u.set("year", year);
  if (show && show !== "current" && /^[a-z]{1,12}$/.test(show)) u.set("show", show);
  const s = u.toString();
  redirect(`/registers/${kind}${s ? `?${s}` : ""}`);
}

/** F1: "Clear filters" forgets the search words too. */
export async function clearRegisterSearch(kind: RegisterKind): Promise<void> {
  if (!isRegisterKind(kind)) notFound();
  (await cookies()).delete(registerSearchCookie(kind));
  redirect(`/registers/${kind}`);
}
