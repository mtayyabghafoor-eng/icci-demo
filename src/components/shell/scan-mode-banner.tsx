// F5 (28 Nov 2026): while this browser is scanning labels into a stocktake,
// or registering labels into a room, every page says so, with "Open" and
// "Stop". Before, nothing on screen showed it, and a label scanned hours
// later (to report a fault, say) went into the morning's stocktake.
import { cookies } from "next/headers";
import Link from "next/link";
import { ScanLine } from "lucide-react";
import { finishRoomRegister } from "@/app/(app)/places/[id]/register/actions";
import { stopScanning } from "@/app/(app)/stocktake/actions";
import { parseRoomCookie, ROOM_COOKIE } from "@/lib/places/room-register";
import { parseStocktakeId, SCANNING_COOKIE } from "@/lib/stocktake/rules";
import { createClient } from "@/lib/supabase/server";

export async function ScanModeBanner() {
  const jar = await cookies();
  const stocktakeId = parseStocktakeId(jar.get(SCANNING_COOKIE)?.value);
  const roomId = parseRoomCookie(jar.get(ROOM_COOKIE)?.value);
  if (!stocktakeId && !roomId) return null;
  const supabase = await createClient();

  if (stocktakeId) {
    // The database shows the stocktake only to a role that may see it; nothing for anyone else.
    const { data } = await supabase.from("stocktakes").select("id, status, locations(name)").eq("id", stocktakeId).maybeSingle();
    const st = data as { id: number; status: string; locations: { name: string } | null } | null;
    if (!st || st.status !== "open") return null;
    return (
      <Strip
        text={<>Labels you scan go into the stocktake of <strong dir="auto">{st.locations?.name ?? "a room"}</strong>.</>}
        open={`/stocktake/${st.id}`}
        stop={stopScanning.bind(null, st.id)}
      />
    );
  }
  const { data } = await supabase.from("locations").select("id, name").eq("id", roomId!).maybeSingle();
  if (!data) return null;
  return (
    <Strip
      text={<>Labels you scan are registered into <strong dir="auto">{data.name as string}</strong>.</>}
      open={`/places/${data.id}/register`}
      stop={finishRoomRegister.bind(null, data.id as string)}
    />
  );
}

function Strip({ text, open, stop }: { text: React.ReactNode; open: string; stop: () => Promise<void> }) {
  return (
    <div role="region" aria-label="Scan mode" className="border-b border-icci-gold-300 bg-icci-gold-100 px-4 py-2 md:px-8 print:hidden" data-testid="scan-mode-banner">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <ScanLine aria-hidden size={20} className="shrink-0 text-icci-green-dark" />
        <p className="min-w-0 flex-1">{text}</p>
        <Link href={open} className="inline-flex min-h-11 items-center font-semibold">
          Open
        </Link>
        <form action={stop}>
          <button type="submit" className="inline-flex min-h-11 items-center rounded-[10px] px-3 font-semibold text-icci-green-dark hover:bg-white/60">
            Stop
          </button>
        </form>
      </div>
    </div>
  );
}
