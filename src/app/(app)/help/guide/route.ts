// G1 (30 Nov 2026): the user guide (a PDF), for signed-in admins only. It
// shows admin screens, so it no longer sits in the public folder, where the
// Library Operator (or anyone with the link, once signed in) could open it.
// The file is in private/help/ (sent with the website, never served as it is).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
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
  const file = await readFile(join(process.cwd(), "private", "help", "ICCI-User-Guide.pdf"));
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="ICCI-User-Guide.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
