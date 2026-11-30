"use client";
import { useActionState, useState } from "react";
import { signIn, type FormState } from "./actions";
import { fieldClass, FormError, SubmitButton } from "./ui";

export function SignInForm({ next }: { next: string }) {
  const [state, action] = useActionState<FormState, FormData>(signIn, { error: null });
  // F5: the password can be shown while typing it, to check it on a phone.
  const [show, setShow] = useState(false);
  // G1: the email address stays in its box after a wrong password.
  const [email, setEmail] = useState("");
  return (
    <form action={action} className="mt-6 space-y-5">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="text-base font-semibold">Email address</span>
        <input name="email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} />
      </label>
      <div className="relative">
        <label className="block">
          <span className="text-base font-semibold">Password</span>
          <input id="password" name="password" type={show ? "text" : "password"} required autoComplete="current-password" className={`${fieldClass} pr-20`} />
        </label>
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
          aria-controls="password"
          className="absolute right-1 bottom-1 inline-flex h-10 items-center rounded-lg px-3 text-sm font-semibold text-icci-green hover:bg-icci-green-50"
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
      <FormError message={state.error} />
      <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
      <p className="text-sm text-icci-ink-60">Forgotten your password or lost your phone? Ask a Super Admin to reset your account.</p>
    </form>
  );
}
