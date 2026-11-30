"use client";
// Round C5: the last step of a first sign-in. Choose your own password.
import { useActionState, useState } from "react";
import { chooseOwnPassword, signOut, type FormState } from "../actions";
import { fieldClass, FormError, SecondaryButton, SubmitButton } from "../ui";

export function NewPasswordForm({ next }: { next: string }) {
  const [state, action] = useActionState<FormState, FormData>(chooseOwnPassword, { error: null });
  // G1: both passwords can be shown while typing them, as on the sign-in page.
  const [show, setShow] = useState(false);
  const type = show ? "text" : "password";
  return (
    <>
      <form action={action} className="mt-6 space-y-5" aria-label="Choose your own password">
        <input type="hidden" name="next" value={next} />
        <FormError message={state.error} />
        <label className="block">
          <span className="text-base font-semibold">New password</span>
          <span className="block text-sm text-icci-ink-60">At least 12 characters, with at least one letter and one number.</span>
          <input id="new-password" name="password" type={type} required minLength={12} autoComplete="new-password" className={fieldClass} />
        </label>
        <label className="block">
          <span className="text-base font-semibold">The same password again</span>
          <input id="new-password-again" name="again" type={type} required minLength={12} autoComplete="new-password" className={fieldClass} />
        </label>
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
          aria-controls="new-password new-password-again"
          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-icci-green hover:bg-icci-green-50"
        >
          {show ? "Hide the passwords" : "Show the passwords"}
        </button>
        <SubmitButton pendingText="Saving…">Save my password and continue</SubmitButton>
      </form>
      <form action={() => signOut()} className="mt-3">
        <SecondaryButton>Cancel and sign out</SecondaryButton>
      </form>
    </>
  );
}
