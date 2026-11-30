"use client";
import { useActionState, useState } from "react";
import { sendLibraryCode, type FormState } from "../actions";
import { fieldClass, FormError, SubmitButton } from "../ui";

export function LibraryEmailForm({ next }: { next: string }) {
  const [state, action] = useActionState<FormState, FormData>(sendLibraryCode, { error: null });
  // G1: the address stays in its box if sending fails.
  const [email, setEmail] = useState("");
  return (
    <form action={action} className="mt-6 space-y-5">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="text-base font-semibold">Email address</span>
        <input name="email" type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} />
      </label>
      <FormError message={state.error} />
      <SubmitButton pendingText="Sending…">Email me a code</SubmitButton>
    </form>
  );
}
