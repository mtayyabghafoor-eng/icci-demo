// F1 (28 Nov 2026): the address an uptime watcher (UptimeRobot) checks every
// few minutes. The sign-in page answers even when the database is down, so
// watching it would say "all well" while nobody can sign in. This asks the
// database's two front doors (sign-in service and data service) and answers
// only "ok" (200) or "not ok" (503): no names, versions or other details. It
// needs no sign-in (src/lib/auth/rules.ts, HEALTH_PATH).
import { connection } from "next/server";
import { requireEnv } from "@/lib/env";

const HEADERS = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet, noimageindex",
};

async function answers(url: string, key: string, init: RequestInit = {}): Promise<boolean> {
  try {
    const r = await fetch(url, { ...init, headers: { apikey: key, ...(init.headers ?? {}) }, cache: "no-store", signal: AbortSignal.timeout(4000) });
    return r.ok;
  } catch {
    return false;
  }
}

export async function GET() {
  // Asked afresh at every check, never answered from a copy made earlier.
  await connection();
  const base = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = requireEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  // G4: the data service is asked one question that only answers "yes"
  // (migration 0065). Its front page, asked before, is now shown only to
  // the master key on Supabase's cloud, so the page wrongly said "not ok".
  const [signIn, data] = await Promise.all([
    answers(`${base}/auth/v1/health`, key),
    answers(`${base}/rest/v1/rpc/health_ping`, key, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }),
  ]);
  if (signIn && data) return Response.json({ ok: true }, { headers: HEADERS });
  console.error(`Health check: ${signIn ? "" : "sign-in service not answering; "}${data ? "" : "data service not answering"}`);
  return Response.json({ ok: false }, { status: 503, headers: HEADERS });
}
