"use client";
// F0 (28 Nov 2026): a form keeps what was typed when the server says no.
// React 19 empties a form handed a server action straight away (<form
// action={...}>) as soon as the server answers, even with a problem, so a
// long entry vanished after one small mistake. This sends the form itself:
// on a problem (an error, a warning, a "same name" question) every box stays
// as typed; on success the form is emptied as before, so a saved note or
// a saved line never sits there looking unsaved.
//
//   const [state, action, pending] = useActionState(save, { error: null });
//   const keep = useKeepForm(action, state, pending);
//   <form {...keep} ...>
import { startTransition, useEffect, useRef, type FormEvent } from "react";

type Answer = { error?: string | null; warning?: string | null; sameName?: unknown[] } | null | undefined;

/** True when the server's answer asks the person to look again. */
export function asksAgain(state: unknown): boolean {
  const s = state as Answer;
  if (!s || typeof s !== "object") return false;
  return Boolean(s.error || s.warning || (Array.isArray(s.sameName) && s.sameName.length > 0));
}

export function useKeepForm<S>(dispatch: (data: FormData) => void, state: S, pending: boolean) {
  const ref = useRef<HTMLFormElement>(null);
  const sent = useRef(false);
  const before = useRef<S>(state);

  useEffect(() => {
    if (!sent.current || pending) return;
    sent.current = false;
    delete ref.current?.dataset.sending;
    // A new answer with a problem: keep everything. No new answer means
    // the server moved on (a redirect), and a new answer without a
    // problem is a success: empty the form as React used to.
    const problem = state !== before.current && asksAgain(state);
    if (!problem) ref.current?.reset();
  }, [state, pending]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // F0: a second tap while the first is still being saved does nothing,
    // so nothing is approved, published or recorded twice on slow Wi-Fi.
    if (sent.current) return;
    const data = new FormData(e.currentTarget);
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | HTMLInputElement | null;
    if (submitter?.name) data.set(submitter.name, submitter.value);
    sent.current = true;
    // G5: every button of the form is greyed out until the answer comes
    // (globals.css, form[data-sending]), including an "Are you sure?" button.
    e.currentTarget.dataset.sending = "yes";
    before.current = state;
    startTransition(() => dispatch(data));
  }

  return { ref, onSubmit };
}
