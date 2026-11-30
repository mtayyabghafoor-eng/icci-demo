// G1 (30 Nov 2026): the user guide (a PDF), for signed-in admins only. It
// shows admin screens, so it no longer sits in the public folder, where the
// Library Operator (or anyone with the link, once signed in) could open it.
// The file is in private/help/ (sent with the website, never served as it is).
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { MAY_READ_GUIDE } from "@/lib/auth/rules";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const id = claims?.claims.sub;
  if (!id) return new Response("Please sign in.", { status: 401 });
  const { data: me } = await supabase.from("app_users").select("role").eq("id", id).maybeSingle();
  if (!me || !MAY_READ_GUIDE.includes(me.role)) {
    return new Response("The user guide is for admins. Your account cannot open it.", { status: 403 });
  }
  // Admins: only after the authenticator code too.
  if (claims.claims.aal !== "aal2") return new Response("Please sign in.", { status: 401 });
  // Sent in pieces (streamed), never as one 5 MB block: the web host limits
  // a single answer to about 4.5 MB.
  const path = join(process.cwd(), "private", "help", "ICCI-User-Guide.pdf");
  const { size } = await stat(path);
  const body = Readable.toWeb(createReadStream(path)) as ReadableStream<Uint8Array>;
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(size),
      "Content-Disposition": 'inline; filename="ICCI-User-Guide.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
