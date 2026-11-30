"use server";
// What happens when "Report a problem" is sent. Runs on the web server as the
// signed-in admin: the database's rules decide what is allowed (no
// consumables, no disposed assets, no switched-off places).
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { friendlyTicketError, isTicketStep, parseStepForm, parseTicketForm } from "@/lib/tickets/rules";
import { photoFrom } from "../items/photos";
import { TICKET_PHOTO_BUCKET } from "./data";
import { NOT_FOUND, anyBad, isId, isUuid, orNull } from "@/lib/action-input";

export type TicketFormState = { error: string | null };

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function reportProblem(
  itemId: string | null,
  damageId: number | null,
  _state: TicketFormState,
  form: FormData,
): Promise<TicketFormState> {
  // Round C3: what the browser handed over is checked first.
  if (anyBad(orNull(isUuid)(itemId), orNull(isId)(damageId))) return { error: NOT_FOUND };
  const get = (name: string) => {
    const v = form.get(name);
    return typeof v === "string" ? v : "";
  };
  const parsed = parseTicketForm(get, itemId);
  if (!parsed.ok) return { error: parsed.error };
  const photo = await photoFrom(form);
  if (typeof photo === "string") return { error: photo };

  const supabase = await createClient();
  let photo_path: string | null = null;
  if (photo) {
    // A new file every time, never replaced or deleted.
    const path = `tickets/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${EXT[photo.type]}`;
    const { error } = await supabase.storage.from(TICKET_PHOTO_BUCKET).upload(path, photo, { contentType: photo.type });
    if (error) return { error: "The photo could not be saved. Please try again, or send without a photo." };
    photo_path = path;
  }

  // P3.6: opened from an earlier damage report: the ticket links to it.
  if (itemId && Number.isSafeInteger(damageId)) {
    const { data, error } = await supabase
      .from("maintenance_tickets")
      .insert({ ...parsed.values, photo_path, asset_event_id: damageId })
      .select("id")
      .single();
    if (error || !data) return { error: friendlyTicketError(error?.message) };
    redirect(`/tickets/${data.id}?done=reported`);
  }

  // A4: one step for the ticket and, if ticked, the damage entry (all or nothing).
  const v = parsed.values;
  const { data: ticketId, error } = await supabase.rpc("report_problem", {
    p_item_id: v.item_id ?? null,
    p_location_id: v.location_id ?? null,
    p_description: v.description,
    p_priority: v.priority,
    p_reported_by: v.reported_by ?? null,
    p_reported_by_person_id: v.reported_by_person_id ?? null,
    p_photo_path: photo_path,
    p_mark_damaged: Boolean(itemId) && get("damaged") === "yes",
  });
  if (error || typeof ticketId !== "number") return { error: friendlyTicketError(error?.message) };
  redirect(`/tickets/${ticketId}?done=${get("damaged") === "yes" && itemId ? "reported-damaged" : "reported"}`);
}

/**
 * One step on a ticket's page (P3.6): assign, change status or priority, add
 * a note (with an optional photo), close, or reopen. Each is a new history
 * entry; the database moves the ticket on from it and refuses anything not
 * allowed (for example closing a ticket twice).
 */
export async function recordTicketStep(ticketId: number, step: string, _state: TicketFormState, form: FormData): Promise<TicketFormState> {
  // Round C3: what the browser handed over is checked first.
  if (anyBad(isId(ticketId))) return { error: NOT_FOUND };
  if (!isTicketStep(step)) return { error: "Unknown step." };
  const get = (name: string) => {
    const v = form.get(name);
    return typeof v === "string" ? v : "";
  };
  const parsed = parseStepForm(step, get);
  if (!parsed.ok) return { error: parsed.error };
  const v = parsed.values;

  const supabase = await createClient();
  let error: { message: string } | null = null;
  if (v.step === "close") {
    ({ error } = await supabase.rpc("close_maintenance_ticket", {
      p_ticket_id: ticketId,
      p_note: v.note,
      p_cost_cents: v.costCents,
      p_repaired_condition: v.repaired,
    }));
  } else {
    let photo_path: string | null = null;
    if (v.step === "note") {
      const photo = await photoFrom(form);
      if (typeof photo === "string") return { error: photo };
      if (photo) {
        const path = `tickets/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${EXT[photo.type]}`;
        const up = await supabase.storage.from(TICKET_PHOTO_BUCKET).upload(path, photo, { contentType: photo.type });
        if (up.error) return { error: "The photo could not be saved. Please try again, or send without a photo." };
        photo_path = path;
      }
    }
    const row =
      v.step === "assign"
        ? { kind: "assigned", new_assignee_person_id: v.person, note: v.note }
        : v.step === "status"
          ? { kind: "status", new_status: v.status, note: v.note }
          : v.step === "priority"
            ? { kind: "priority", new_priority: v.priority, note: v.note }
            : v.step === "note"
              ? { kind: "note", note: v.note, photo_path }
              : v.step === "refer"
                ? { kind: "referred", company_id: v.company, company_job_ref: v.jobRef, note: v.note }
                : { kind: "reopened", note: v.note };
    ({ error } = await supabase.from("maintenance_ticket_events").insert({ ticket_id: ticketId, ...row }));
  }
  if (error) return { error: friendlyTicketError(error.message) };
  // G5: "at" changes with every save, so the forms start empty again (a
  // second note no longer sends the first note's photo).
  redirect(`/tickets/${ticketId}?done=${step}&at=${Date.now().toString(36)}`);
}
