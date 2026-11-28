// The daily reminder timer's address (slice P2.9). Vercel's timer calls it
// once a morning with "Authorization: Bearer <CRON_SECRET>". Without the
// right key it answers "Not allowed" and does nothing. The database checks
// the key again (by fingerprint) before running anything. It answers with
// counts only, never titles or addresses.
import { createClient } from "@supabase/supabase-js";
import { requireEnv } from "@/lib/env";
import { runAndDeliver } from "@/lib/reminders/deliver";
import { bearerKey, sameSecret } from "@/lib/reminders/rules";

export async function GET(request: Request) {
  const key = bearerKey(request.headers.get("authorization"));
  if (!sameSecret(key, process.env.CRON_SECRET)) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  // A visitor who is not signed in: the browser-safe key only, never the master key.
  const client = createClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  try {
    const { run, outcomes } = await runAndDeliver(client, key);
    const count = (o: string) => outcomes.filter((x) => x.outcome === o).length;
    const failed = count("failed");
    // F1: when an email could not be sent, the timer is told so (502), so
    // Vercel marks the run as failed and someone notices. The failed emails
    // are kept and tried again at the next run, as before.
    if (failed > 0) console.error(`Reminders: ${failed} email(s) could not be sent; they are tried again at the next run.`);
    return Response.json(
      {
        run_on: run.run_on,
        reminders: run.items.length,
        emails: { sent: count("sent"), recorded_only: count("recorded only"), failed },
      },
      { status: failed > 0 ? 502 : 200 },
    );
  } catch (e) {
    // F1: written to the server's log (no names or addresses are in it).
    console.error("Reminders could not be run:", e instanceof Error ? e.message : e);
    return Response.json({ error: "The reminders could not be run." }, { status: 500 });
  }
}
