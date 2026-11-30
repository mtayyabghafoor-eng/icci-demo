"use server";
// G5 (30 Nov 2026): "Stop" on the scan-mode banner ends scan mode where you
// are. It used to open the stocktake or the place, so anything half typed on
// the page (an expense claim, a ticket) was lost. Only this browser's own
// "scanning into" note is forgotten; nothing is recorded or changed.
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { ROOM_COOKIE } from "@/lib/places/room-register";
import { SCANNING_COOKIE } from "@/lib/stocktake/rules";

export async function stopScanModeHere(kind: "stocktake" | "room"): Promise<void> {
  (await cookies()).delete(kind === "stocktake" ? SCANNING_COOKIE : ROOM_COOKIE);
  refresh();
}
