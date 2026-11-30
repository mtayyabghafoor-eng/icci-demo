"use client";
// The stock forms. Phone-first: big boxes, a number keypad, three fields or fewer.
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { FormError } from "@/app/sign-in/ui";
import { decideCorrection, recordOne, recordWeeklyCount, requestCorrection, type StockFormState } from "./actions";
import { Stepper } from "@/components/ui/stepper";
import { fieldClass, SaveBar } from "@/components/ui";
import { quantityWord, unitPlural } from "@/lib/ui/text";

const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-icci-green-dark font-semibold text-white! shadow-sm transition-colors duration-150 hover:bg-icci-green-900 disabled:opacity-60 min-h-12 w-full px-6 text-lg sm:w-auto";
const none: StockFormState = { error: null };

/** Sends the form without React clearing it, so typed numbers survive a problem. */
function keep(action: (data: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.name) data.set(submitter.name, submitter.value);
    startTransition(() => action(data));
  };
}

function NumberBox(props: { name: string; label: string; unit: string; autoFocus?: boolean; min?: number }) {
  return (
    <label className="block">
      <span className="font-semibold">{props.label}</span>
      <span className="mt-2 flex flex-wrap items-center gap-3">
        <Stepper name={props.name} required min={props.min ?? 0} autoFocus={props.autoFocus} />
        <span className="text-lg">{unitPlural(props.unit)}</span>
      </span>
    </label>
  );
}

/** "Count this shelf" or "Add stock" for one item. */
export function QuantityForm({ itemId, kind, unit }: { itemId: string; kind: "count" | "restock"; unit: string }) {
  const [state, action, pending] = useActionState(recordOne.bind(null, itemId, kind), none);
  return (
    <form onSubmit={keep(action)} className="mt-4 space-y-4 rounded-2xl border border-icci-line bg-white shadow-card p-5">
      <NumberBox
        name="quantity"
        label={kind === "count" ? "How many are on the shelf now?" : "How many are you adding?"}
        unit={unit}
        min={kind === "restock" ? 1 : 0}
        autoFocus
      />
      <FormError message={state.error} />
      <SaveBar cancelHref={`/items/${itemId}`}>
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Saving…" : kind === "count" ? "Save count" : "Add stock"}
        </button>
      </SaveBar>
    </form>
  );
}

export function CorrectionForm({ itemId, entryId, unit }: { itemId: string; entryId: number; unit: string }) {
  const [state, action, pending] = useActionState(requestCorrection.bind(null, itemId, entryId), none);
  return (
    <form onSubmit={keep(action)} className="mt-4 space-y-4 rounded-2xl border border-icci-line bg-white shadow-card p-5">
      <NumberBox name="quantity" label="What should the number have been?" unit={unit} autoFocus />
      <label className="block">
        <span className="font-semibold">Reason</span>
        <textarea dir="auto" name="reason" required rows={3} maxLength={1000} placeholder="e.g. Typed 10 instead of 12" className={fieldClass} />
      </label>
      <FormError message={state.error} />
      <SaveBar cancelHref={`/items/${itemId}`}>
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Sending…" : "Send for approval"}
        </button>
      </SaveBar>
    </form>
  );
}

export function DecideForm({ adjustmentId }: { adjustmentId: number }) {
  const [state, action, pending] = useActionState(decideCorrection.bind(null, adjustmentId), none);
  return (
    <form onSubmit={keep(action)} className="mt-3 space-y-3">
      <label className="block">
        <span className="font-semibold">Note</span> <span className="text-sm">(needed if you reject)</span>
        <input dir="auto" name="note" maxLength={1000} className={fieldClass} />
      </label>
      <FormError message={state.error} />
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          name="decision"
          value="approved"
          disabled={pending}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-icci-green-dark font-semibold text-white! shadow-sm transition-colors duration-150 hover:bg-icci-green-900 disabled:opacity-60 px-5"
        >
          Approve
        </button>
        <button
          type="submit"
          name="decision"
          value="rejected"
          disabled={pending}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-icci-error/50 bg-white px-5 py-2 font-semibold text-icci-error! transition-colors duration-150 hover:border-icci-error hover:bg-[var(--icci-bad-fill)] disabled:opacity-60"
        >
          Reject
        </button>
      </div>
    </form>
  );
}

export type CountRow = { itemId: string; name: string; label: string; place: string; unit: string; lastQuantity: number | null };

/** The weekly count: one box per shelf item. Empty boxes are skipped. */
export function WeeklyCountForm({ roomId, rows }: { roomId: string; rows: CountRow[] }) {
  const [state, action, pending] = useActionState(recordWeeklyCount.bind(null, roomId), none);
  const form = useRef<HTMLFormElement>(null);
  const sending = useRef(false);
  // A refused count comes back to this form: it is unsaved again.
  useEffect(() => {
    sending.current = false;
  }, [state]);
  useLeaveWarning(form, sending);
  // D4: how many shelves have a number so far, shown beside Save.
  const [done, setDone] = useState(0);
  return (
    <form
      ref={form}
      onKeyDown={(e) => {
        // F0: the phone keypad's "Next" (Enter) moves to the next shelf's box
        // instead of saving the whole count after the first one. On the last
        // box it closes the keypad, so Save is in view.
        const box = e.target as HTMLInputElement;
        if (e.key !== "Enter" || !box.name?.startsWith("qty:")) return;
        e.preventDefault();
        const boxes = Array.from(form.current?.querySelectorAll<HTMLInputElement>('input[name^="qty:"]') ?? []);
        const next = boxes[boxes.indexOf(box) + 1];
        // G5: brought to the middle of the screen, never left behind the Save bar.
        if (next) {
          next.focus({ preventScroll: true });
          next.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        } else box.blur();
      }}
      onInput={() => setDone(Array.from(form.current?.querySelectorAll<HTMLInputElement>('input[name^="qty:"]') ?? []).filter((i) => i.value.trim() !== "").length)}
      onSubmit={(e) => {
        sending.current = true;
        keep(action)(e);
      }}
      className="mt-4"
    >
      {byShelf(rows).map(([place, shelfRows]) => (
        <section key={place} className="mt-5 first:mt-0" aria-label={place} data-testid="count-shelf">
          <h2 className="mb-2 text-base font-bold text-icci-green-dark" dir="auto">
            {place}
          </h2>
      <ol className="space-y-2">
        {shelfRows.map((r) => {
          const problem = state.fieldErrors?.[r.itemId];
          return (
            <li key={r.itemId} id={`row-${r.label}`} className="rounded-2xl border border-icci-line bg-white shadow-card p-4">
              <label className="grid items-center gap-x-3 gap-y-1 sm:grid-cols-[1fr_auto]">
                <span>
                  <span dir="auto" className="block font-semibold">{r.name}</span>
                  <span className="block text-sm">
                    {r.label} · {r.place} · now: {r.lastQuantity == null ? "not counted yet" : quantityWord(r.lastQuantity, r.unit)}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Stepper
                    name={`qty:${r.itemId}`}
                    aria-label={`Count of ${r.name} (${r.label})`}
                    what={r.name}
                    min={0}
                    enterKeyHint="next"
                    aria-invalid={problem ? true : undefined}
                    className={problem ? "border-icci-error!" : undefined}
                  />
                  <span className="min-w-14 text-base">{unitPlural(r.unit)}</span>
                </span>
              </label>
              {problem && <p className="mt-1 text-sm text-icci-error">{problem}</p>}
            </li>
          );
        })}
      </ol>
        </section>
      ))}
      <div className="sticky-actions mt-4 space-y-2 border-t-2 border-icci-gold bg-icci-page py-3">
        <FormError message={state.error} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="submit" disabled={pending} className={primary}>
            {pending ? "Saving…" : "Save count"}
          </button>
          <span className="text-base font-semibold text-icci-green-dark" data-testid="count-progress" aria-live="polite">
            {done} of {rows.length} counted
          </span>
          <span className="sr-only">{done < rows.length ? "Empty boxes are skipped." : ""}</span>
        </div>
      </div>
    </form>
  );
}

/**
 * A2: counts typed but not saved are not lost by a stray tap. Leaving by a
 * link (the menu, Back, the bottom bar) asks first; closing or reloading the
 * page gets the browser's own "Leave site?" question. Saving never asks.
 */
function useLeaveWarning(form: React.RefObject<HTMLFormElement | null>, sending: React.RefObject<boolean>) {
  useEffect(() => {
    const counted = () =>
      Array.from(form.current?.querySelectorAll<HTMLInputElement>('input[name^="qty:"]') ?? []).filter((i) => i.value.trim() !== "").length;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (sending.current || counted() === 0) return;
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (sending.current || e.defaultPrevented) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || form.current?.contains(link)) return;
      const n = counted();
      if (n === 0) return;
      const what = n === 1 ? "1 shelf" : `${n} shelves`;
      if (!window.confirm(`You have counted ${what} but not saved. Leave without saving?`)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    // Capture: asked before the app's own link handling starts the move.
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [form, sending]);
}

/** F5: the rows under each shelf's name, shelves in the order they come. */
function byShelf(rows: CountRow[]): [string, CountRow[]][] {
  const groups = new Map<string, CountRow[]>();
  for (const r of rows) groups.set(r.place, [...(groups.get(r.place) ?? []), r]);
  return [...groups];
}
