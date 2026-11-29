// F6 (28 Nov 2026): a claim's PDF receipt, handed over by this website
// itself so the book reader beside "Approve" can read it (the reader may only
// fetch from this website). The database decides who may see the claim and
// its file. Never kept by the browser; opened, not saved, by default.
import { RECEIPT_BUCKET } from "@/lib/expenses/claims";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; fileId: string }> }) {
  const { id, fileId } = await params;
  if (!/^\d{1,12}$/.test(id) || !/^\d{1,12}$/.test(fileId)) return new Response("Not found.", { status: 404 });
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims.sub || claims.claims.aal !== "aal2") return new Response("Please sign in.", { status: 401 });
  const { data: row } = await supabase.from("expense_files").select("claim_id, file_path").eq("id", Number(fileId)).maybeSingle();
  if (!row || row.claim_id !== Number(id) || !String(row.file_path).endsWith(".pdf")) return new Response("Not found.", { status: 404 });
  const { data: file, error } = await supabase.storage.from(RECEIPT_BUCKET).download(row.file_path);
  if (error || !file) return new Response("The PDF could not be read. Please try again.", { status: 502 });
  return new Response(file, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="receipt-${id}-${fileId}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
