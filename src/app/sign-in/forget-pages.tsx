"use client";
// F1 (28 Nov 2026): the sign-in page is where every sign-out ends up. On a
// shared computer the browser forgets what the last person's pages
// remembered (the list to go back to, where the cursor was), so the next
// person sees none of it.
import { useEffect } from "react";

export function ForgetPages() {
  useEffect(() => {
    try {
      window.sessionStorage.clear();
    } catch {
      // Storage switched off in this browser: nothing was kept.
    }
  }, []);
  return null;
}
